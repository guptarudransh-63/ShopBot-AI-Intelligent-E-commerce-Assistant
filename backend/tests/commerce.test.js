const request = require('supertest');
const { createApp } = require('../app');
const { Category, Product, Coupon, Order, InventoryReservation } = require('../models');
const { releaseExpiredReservations } = require('../services/inventoryService');

const app = createApp();

async function seedFixture() {
  const cat = await Category.create({ name: 'Audio', slug: 'audio', icon: 'Headphones' });
  const headphones = await Product.create({
    title: 'Pulse ANC Wireless Headphones',
    slug: 'pulse-anc-wireless-headphones',
    sku: 'AUD-101',
    brand: 'SonicCore',
    category: cat._id,
    description: 'Active noise cancelling wireless headphones with 45h battery.',
    price: 2500,
    compareAtPrice: 3999,
    stock: 5,
    reservedStock: 0,
    tags: ['wireless', 'headphones', 'anc'],
    isFeatured: true,
    isActive: true,
  });
  await Coupon.create({
    code: 'SAVE10',
    discountType: 'percent',
    discountValue: 10,
    minOrderAmount: 1000,
    isActive: true,
  });

  const reg = await request(app).post('/api/auth/register').send({
    name: 'Buyer One',
    email: 'buyer1@example.com',
    password: 'Password@123',
  });
  const reg2 = await request(app).post('/api/auth/register').send({
    name: 'Buyer Two',
    email: 'buyer2@example.com',
    password: 'Password@123',
  });

  return { cat, headphones, token1: reg.body.data.token, token2: reg2.body.data.token };
}

const addressPayload = {
  customerInfo: { name: 'Buyer One', email: 'buyer1@example.com', phone: '+91 9876543210' },
  shippingAddress: {
    fullName: 'Buyer One',
    phone: '+91 9876543210',
    line1: '100 MG Road',
    city: 'Bengaluru',
    state: 'Karnataka',
    postalCode: '560001',
    country: 'India',
  },
  paymentMethod: 'mock_card',
};

describe('Catalog, Cart, Inventory Reservation & Idempotent Orders', () => {
  test('searches products by keyword and maxPrice', async () => {
    await seedFixture();
    const res = await request(app).get('/api/products?q=wireless&maxPrice=3000&inStock=true');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].price).toBe(2500);
  });

  test('cart operations calculate totals with coupon and reserve stock without overselling', async () => {
    const { headphones, token1, token2 } = await seedFixture();

    // Buyer 1 adds 4 of 5 units and applies coupon
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token1}`)
      .send({ productId: String(headphones._id), quantity: 4 })
      .expect(201);

    const couponRes = await request(app)
      .post('/api/cart/coupon')
      .set('Authorization', `Bearer ${token1}`)
      .send({ code: 'SAVE10' })
      .expect(200);
    expect(couponRes.body.data.cart.subtotal).toBe(10000);
    expect(couponRes.body.data.cart.discountAmount).toBe(1000);

    // Buyer 1 creates draft order -> reserves 4 units
    const draft1 = await request(app)
      .post('/api/orders/drafts')
      .set('Authorization', `Bearer ${token1}`)
      .send(addressPayload)
      .expect(201);
    expect(draft1.body.data.draftOrder.status).toBe('active');

    const freshAfterHold = await Product.findById(headphones._id);
    expect(freshAfterHold.stock).toBe(5);
    expect(freshAfterHold.reservedStock).toBe(4);

    // Buyer 2 cannot reserve 2 units (only 1 unreserved)
    const add2 = await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token2}`)
      .send({ productId: String(headphones._id), quantity: 2 });
    expect(add2.status).toBe(400);
  });

  test('releases expired reservations automatically during sweep', async () => {
    const { headphones, token1 } = await seedFixture();
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token1}`)
      .send({ productId: String(headphones._id), quantity: 3 })
      .expect(201);

    const draftRes = await request(app)
      .post('/api/orders/drafts')
      .set('Authorization', `Bearer ${token1}`)
      .send(addressPayload)
      .expect(201);

    // Backdate expiration
    await InventoryReservation.updateMany(
      { draftOrder: draftRes.body.data.draftOrder._id },
      { $set: { expiresAt: new Date(Date.now() - 1000) } }
    );

    const sweep = await releaseExpiredReservations();
    expect(sweep.releasedCount).toBe(1);

    const after = await Product.findById(headphones._id);
    expect(after.reservedStock).toBe(0);
  });

  test('idempotent order confirmation never duplicates orders or double-decrements stock', async () => {
    const { headphones, token1 } = await seedFixture();
    await request(app)
      .post('/api/cart/items')
      .set('Authorization', `Bearer ${token1}`)
      .send({ productId: String(headphones._id), quantity: 2 })
      .expect(201);

    const draft = await request(app)
      .post('/api/orders/drafts')
      .set('Authorization', `Bearer ${token1}`)
      .send(addressPayload)
      .expect(201);

    const key = 'idem-key-1234567890';
    const confirm1 = await request(app)
      .post('/api/orders/confirm')
      .set('Authorization', `Bearer ${token1}`)
      .send({ draftOrderId: draft.body.data.draftOrder._id, idempotencyKey: key });
    expect(confirm1.status).toBe(201);
    expect(confirm1.body.data.idempotentReplay).toBe(false);
    expect(confirm1.body.data.order.payment.isMock).toBe(true);

    // Replay same request
    const confirm2 = await request(app)
      .post('/api/orders/confirm')
      .set('Authorization', `Bearer ${token1}`)
      .send({ draftOrderId: draft.body.data.draftOrder._id, idempotencyKey: key });
    expect(confirm2.status).toBe(200);
    expect(confirm2.body.data.idempotentReplay).toBe(true);
    expect(confirm2.body.data.order._id).toBe(confirm1.body.data.order._id);

    const orderCount = await Order.countDocuments({});
    expect(orderCount).toBe(1);

    const finalProduct = await Product.findById(headphones._id);
    expect(finalProduct.stock).toBe(3);
    expect(finalProduct.reservedStock).toBe(0);
    expect(finalProduct.soldCount).toBe(2);
  });
});
