const request = require('supertest');
const { createApp } = require('../app');
const { User } = require('../models');

const app = createApp();

describe('Authentication & RBAC', () => {
  test('registers a new customer, hides passwordHash, and returns JWT', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({
        name: 'Test Shopper',
        email: 'shopper@example.com',
        password: 'StrongPassword@123',
        phone: '+91 90000 11111',
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.role).toBe('customer');
    expect(res.body.data.user.passwordHash).toBeUndefined();
  });

  test('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'First',
      email: 'dup@example.com',
      password: 'Password@123',
    });

    const res = await request(app).post('/api/auth/register').send({
      name: 'Second',
      email: 'dup@example.com',
      password: 'Password@123',
    });

    expect(res.status).toBe(409);
  });

  test('logs in valid user and rejects wrong password', async () => {
    await request(app).post('/api/auth/register').send({
      name: 'Alice',
      email: 'alice@example.com',
      password: 'Password@123',
    });

    const bad = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'WrongPassword',
    });
    expect(bad.status).toBe(401);

    const ok = await request(app).post('/api/auth/login').send({
      email: 'alice@example.com',
      password: 'Password@123',
    });
    expect(ok.status).toBe(200);
    expect(ok.body.data.token).toBeTruthy();

    const me = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${ok.body.data.token}`);
    expect(me.status).toBe(200);
    expect(me.body.data.user.email).toBe('alice@example.com');
  });

  test('blocks customer from admin analytics endpoint (RBAC 403)', async () => {
    const reg = await request(app).post('/api/auth/register').send({
      name: 'Regular Customer',
      email: 'cust@example.com',
      password: 'Password@123',
    });

    const denied = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${reg.body.data.token}`);
    expect(denied.status).toBe(403);

    // Promote to admin and verify access
    await User.findByIdAndUpdate(reg.body.data.user._id, { role: 'admin' });
    const allowed = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${reg.body.data.token}`);
    expect(allowed.status).toBe(200);
    expect(allowed.body.data.kpis).toBeDefined();
  });
});
