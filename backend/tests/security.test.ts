import { afterEach, describe, expect, it } from 'vitest';
import request from 'supertest';
import { buildTestApp } from './testApp';
import { createTestUser, TEST_PASSWORD } from './helpers';
import { User } from '../src/models/User';
import { Task } from '../src/models/Task';
import { BlacklistedToken } from '../src/models/BlacklistedToken';
import { assertSecureConfig, trustedProxyHops } from '../src/config/security';

const app = buildTestApp();
const DEMO_EMAIL = 'demo@example.com';

const login = (email: string) =>
  request(app).post('/api/auth/login').send({ email, password: TEST_PASSWORD });

const createDemo = () =>
  User.create({ name: 'Demo', email: DEMO_EMAIL, password: TEST_PASSWORD, isDemo: true });

const tryToWrite = (token: string) =>
  request(app)
    .post('/api/tasks')
    .set('Authorization', `Bearer ${token}`)
    .send({ title: 'Blocked' });

afterEach(() => {
  delete process.env.ADMIN_EMAILS;
});

describe('Demo account stays read-only', () => {
  it('after a normal password login', async () => {
    await createDemo();
    const res = await login(DEMO_EMAIL);
    expect(res.status).toBe(200);
    expect((await tryToWrite(res.body.data.accessToken)).status).toBe(403);
  });

  it('after a token refresh', async () => {
    await createDemo();
    const agent = await request(app).post('/api/auth/demo-login').send({});
    const res = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', agent.headers['set-cookie']);
    expect(res.status).toBe(200);
    expect((await tryToWrite(res.body.data.accessToken)).status).toBe(403);
  });
});

describe('Admin access', () => {
  const dashboard = (auth: string) =>
    request(app).get('/api/admin/dashboard').set('Authorization', auth);

  it('is not granted to the only registered user', async () => {
    const user = await createTestUser();
    expect((await dashboard(user.authHeader)).status).toBe(403);
  });

  it('is granted through ADMIN_EMAILS', async () => {
    const user = await createTestUser({ email: 'boss@example.com' });
    process.env.ADMIN_EMAILS = ' Boss@example.com , ';
    expect((await dashboard(user.authHeader)).status).toBe(200);
  });

  it('is never granted to a demo account', async () => {
    await createDemo();
    process.env.ADMIN_EMAILS = DEMO_EMAIL;
    const res = await login(DEMO_EMAIL);
    expect((await dashboard(`Bearer ${res.body.data.accessToken}`)).status).toBe(403);
  });

  it('can end the sessions of another user', async () => {
    const admin = await createTestUser({ email: 'boss@example.com' });
    const target = await createTestUser();
    process.env.ADMIN_EMAILS = admin.email;
    const session = await login(target.email);
    const refresh = () =>
      request(app).post('/api/auth/refresh').set('Cookie', session.headers['set-cookie']);
    expect((await refresh()).status).toBe(200);

    const res = await request(app)
      .post('/api/admin/user-action')
      .set('Authorization', admin.authHeader)
      .send({ userId: target.id, action: 'force-logout', reason: 'Lost device' });
    expect(res.status).toBe(200);
    expect((await refresh()).status).toBe(401);
  });

  it('shows failed logins in the analytics', async () => {
    const admin = await createTestUser({ email: 'boss@example.com' });
    process.env.ADMIN_EMAILS = admin.email;
    await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@example.com', password: 'wrong' });
    const res = await request(app)
      .get('/api/admin/analytics')
      .set('Authorization', admin.authHeader);
    expect(res.body.data.trends.logins).toHaveLength(1);
  });
});

describe('Input handling', () => {
  it('rejects query operators in task filters', async () => {
    const user = await createTestUser();
    await Task.create({ title: 'Mine', status: 'todo', priority: 'low', owner: user.id });
    const res = await request(app)
      .get('/api/tasks?status[$ne]=done')
      .set('Authorization', user.authHeader);
    expect(res.status).toBe(422);
  });

  it('answers malformed ids with 400', async () => {
    const user = await createTestUser();
    const res = await request(app)
      .get('/api/tasks/not-an-id')
      .set('Authorization', user.authHeader);
    expect(res.status).toBe(400);
  });
});

describe('Token blacklist', () => {
  it('stores only a hash and still blocks the token after logout', async () => {
    const user = await createTestUser();
    const session = await login(user.email);
    const cookie = session.headers['set-cookie'];
    await request(app).post('/api/auth/logout').set('Cookie', cookie);

    const [entry] = await BlacklistedToken.find();
    expect(entry.token).toMatch(/^[0-9a-f]{64}$/);
    const res = await request(app).post('/api/auth/refresh').set('Cookie', cookie);
    expect(res.status).toBe(401);
  });
});

describe('Production configuration', () => {
  const strong = {
    NODE_ENV: 'production',
    JWT_ACCESS_SECRET: 'a'.repeat(40),
    JWT_REFRESH_SECRET: 'b'.repeat(40),
  };

  it('accepts strong, different secrets', () => {
    expect(() => assertSecureConfig(strong)).not.toThrow();
  });

  it.each([
    ['missing', undefined],
    ['short', 'short'],
    ['placeholder', 'your-super-secret-access-key-change-this'],
    ['identical', 'b'.repeat(40)],
  ])('rejects a %s access secret', (_label, value) => {
    expect(() => assertSecureConfig({ ...strong, JWT_ACCESS_SECRET: value })).toThrow();
  });

  it('trusts no proxy by default', () => {
    expect(trustedProxyHops({})).toBe(0);
    expect(trustedProxyHops({ TRUST_PROXY: '1' })).toBe(1);
  });
});
