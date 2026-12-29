const http = require('http');
const request = require('supertest');
const { io: ioClient } = require('socket.io-client');
const { createApp } = require('../app');
const { initSocket } = require('../socket');
const { Category, Product, User, SupportTicket } = require('../models');

const app = createApp();

async function seedCatalogAndUsers() {
  const audioCat = await Category.create({ name: 'Audio', slug: 'audio', icon: 'Headphones' });
  const laptopCat = await Category.create({ name: 'Laptops', slug: 'laptops', icon: 'Laptop' });

  const hp = await Product.create({
    title: 'Pulse ANC Wireless Headphones',
    slug: 'pulse-anc-wireless-headphones',
    sku: 'AUD-101',
    brand: 'SonicCore',
    category: audioCat._id,
    description: 'Wireless ANC headphones under ₹3,000.',
    price: 2799,
    stock: 20,
    tags: ['wireless', 'headphones', 'anc'],
    specs: { battery: '45 hrs', anc: '38dB' },
    isActive: true,
  });

  await Product.create({
    title: 'AeroBook Pro 14 Developer Laptop',
    slug: 'aerobook-pro-14',
    sku: 'LAP-201',
    brand: 'AeroTech',
    category: laptopCat._id,
    description: 'Laptop for programming with 16GB RAM.',
    price: 78990,
    stock: 10,
    tags: ['laptop', 'programming'],
    specs: { ram: '16GB', storage: '1TB' },
    isActive: true,
  });

  const custRes = await request(app).post('/api/auth/register').send({
    name: 'AI Customer',
    email: 'ai.customer@example.com',
    password: 'Password@123',
  });
  const agentPass = await User.hashPassword('Password@123');
  const agentUser = await User.create({
    name: 'Support Agent',
    email: 'agent.test@example.com',
    passwordHash: agentPass,
    role: 'agent',
  });
  const agentLogin = await request(app).post('/api/auth/login').send({
    email: 'agent.test@example.com',
    password: 'Password@123',
  });

  return {
    hp,
    customerToken: custRes.body.data.token,
    customerId: custRes.body.data.user._id,
    agentToken: agentLogin.body.data.token,
    agentId: String(agentUser._id),
  };
}

describe('AI Assistant Function Calling Fallback & Socket.IO Human Support', () => {
  test('AI executes real search, add_to_cart, ticket creation, and handoff stops AI', async () => {
    const { customerToken } = await seedCatalogAndUsers();

    const statusRes = await request(app).get('/api/chat/status');
    expect(statusRes.status).toBe(200);
    expect(statusRes.body.data.provider).toBe('deterministic_fallback');
    expect(statusRes.body.data.isFallback).toBe(true);

    // 1. Natural language search
    const searchMsg = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ message: 'Find wireless headphones under ₹3,000' });
    expect(searchMsg.status).toBe(200);
    expect(searchMsg.body.data.assistantMessage.aiMeta.isFallback).toBe(true);
    expect(searchMsg.body.data.assistantMessage.toolCalls[0].name).toBe('search_products');
    expect(searchMsg.body.data.assistantMessage.productCards[0].price).toBe(2799);

    const convId = searchMsg.body.data.conversation._id;

    // 2. Add to cart via AI
    const addMsg = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ conversationId: convId, message: 'Add Pulse ANC Wireless Headphones to my cart' });
    expect(addMsg.status).toBe(200);
    expect(addMsg.body.data.assistantMessage.toolCalls[0].name).toBe('add_to_cart');
    expect(addMsg.body.data.assistantMessage.cartSummary.itemCount).toBe(1);

    // 3. Create support ticket via AI
    const ticketMsg = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ conversationId: convId, message: 'Help me with a return for my defective item' });
    expect(ticketMsg.status).toBe(200);
    expect(ticketMsg.body.data.assistantMessage.toolCalls[0].name).toBe('create_support_ticket');
    expect(await SupportTicket.countDocuments({})).toBe(1);

    // 4. Request human handoff -> AI transfers and stops replying afterward
    const handoffMsg = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ conversationId: convId, message: 'Connect me to a human support agent please' });
    expect(handoffMsg.status).toBe(200);
    expect(handoffMsg.body.data.conversation.mode).toBe('human_requested');
    expect(handoffMsg.body.data.awaitingHuman).toBe(true);

    const afterHandoff = await request(app)
      .post('/api/chat/message')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ conversationId: convId, message: 'Are you still there?' });
    expect(afterHandoff.status).toBe(200);
    expect(afterHandoff.body.data.assistantMessage).toBeNull();
    expect(afterHandoff.body.data.awaitingHuman).toBe(true);
  });

  test('Socket.IO rejects unauthenticated clients and delivers live agent handoff messages', async () => {
    const { customerToken, agentToken } = await seedCatalogAndUsers();
    const server = http.createServer(app);
    initSocket(server);
    await new Promise((resolve) => server.listen(0, resolve));
    const { port } = server.address();
    const url = `http://127.0.0.1:${port}`;

    // Reject missing JWT
    const unauthClient = ioClient(url, { transports: ['websocket'], reconnection: false });
    const unauthErr = await new Promise((resolve) => {
      unauthClient.on('connect_error', (err) => resolve(err));
    });
    expect(unauthErr.message).toMatch(/AUTHENTICATION_REQUIRED/);
    unauthClient.close();

    // Authenticated customer + agent live exchange
    const custSocket = ioClient(url, { auth: { token: customerToken }, transports: ['websocket'] });
    const agentSocket = ioClient(url, { auth: { token: agentToken }, transports: ['websocket'] });

    await Promise.all([
      new Promise((resolve) => custSocket.on('connect', resolve)),
      new Promise((resolve) => agentSocket.on('connect', resolve)),
    ]);

    const convRes = await request(app)
      .post('/api/chat/conversations')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ title: 'Live Test' });
    const convId = convRes.body.data.conversation._id;

    await new Promise((resolve) => custSocket.emit('conversation:join', { conversationId: convId }, resolve));
    await request(app)
      .post('/api/support/handoff')
      .set('Authorization', `Bearer ${customerToken}`)
      .send({ conversationId: convId, reason: 'Need human help' })
      .expect(200);

    await new Promise((resolve) => agentSocket.emit('conversation:join', { conversationId: convId }, resolve));

    const receivedByCustomer = new Promise((resolve) => {
      custSocket.on('message:new', (msg) => {
        if (msg.senderRole === 'agent') resolve(msg);
      });
    });

    await new Promise((resolve) => {
      agentSocket.emit('message:send', { conversationId: convId, content: 'Hi! This is Priya, a live support agent.' }, resolve);
    });

    const delivered = await receivedByCustomer;
    expect(delivered.content).toContain('live support agent');

    custSocket.close();
    agentSocket.close();
    await new Promise((resolve) => server.close(resolve));
  });
});
