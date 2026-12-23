import { afterEach, describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import { buildTestApp } from './testApp';
import { createTestUser, TEST_PASSWORD } from './helpers';
import { User } from '../src/models/User';
import { SecurityEvent } from '../src/models/SecurityEvent';
import { Sprint } from '../src/models/Sprint';
import { seedDemo } from '../src/scripts/seedDemo';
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
    TRUST_PROXY: '1',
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

  it.each([undefined, '', 'true', '-1'])('rejects TRUST_PROXY=%s', (value) => {
    expect(() => assertSecureConfig({ ...strong, TRUST_PROXY: value })).toThrow(/TRUST_PROXY/);
  });

  it('stays strict when NODE_ENV is missing', () => {
    expect(() => assertSecureConfig({})).toThrow();
    expect(() => assertSecureConfig({ NODE_ENV: 'development' })).not.toThrow();
  });

  it('trusts no proxy by default', () => {
    expect(trustedProxyHops({})).toBe(0);
    expect(trustedProxyHops({ TRUST_PROXY: '1' })).toBe(1);
  });
});

describe('Refresh tokens', () => {
  const refresh = (cookie: string) =>
    request(app).post('/api/auth/refresh').set('Cookie', cookie);
  const cookieOf = (res: request.Response): string => res.headers['set-cookie'][0];
  const makeOlder = () =>
    BlacklistedToken.updateMany({}, { blacklistedAt: new Date(Date.now() - 60_000) });

  it('are replaced on every use', async () => {
    const user = await createTestUser();
    const first = cookieOf(await login(user.email));
    const res = await refresh(first);
    expect(res.status).toBe(200);
    expect(cookieOf(res)).not.toBe(first);
    expect((await refresh(cookieOf(res))).status).toBe(200);
  });

  it('end all sessions when an old one shows up again', async () => {
    const user = await createTestUser();
    const stolen = cookieOf(await login(user.email));
    const current = cookieOf(await refresh(stolen));
    await makeOlder();
    expect((await refresh(stolen)).status).toBe(401);
    expect((await refresh(current)).status).toBe(401);
  });

  it('tolerate two tabs refreshing at the same moment', async () => {
    const user = await createTestUser();
    const cookie = cookieOf(await login(user.email));
    const results = await Promise.all([refresh(cookie), refresh(cookie)]);
    expect(results.map((r) => r.status)).toEqual([200, 200]);
  });

  it('do not let one demo visitor end the session of another', async () => {
    await createDemo();
    const demo = () => request(app).post('/api/auth/demo-login').send({});
    const [a, b] = [cookieOf(await demo()), cookieOf(await demo())];
    expect(a).not.toBe(b);
    await refresh(a);
    await makeOlder();
    expect((await refresh(a)).status).toBe(401);
    expect((await refresh(b)).status).toBe(200);
  });
});

describe('Login protection', () => {
  const fail = (email: string) =>
    request(app).post('/api/auth/login').send({ email, password: 'wrong' });
  const failFrom = (email: string, ipAddress: string) =>
    SecurityEvent.create({ email, ipAddress, eventType: 'login_failure' });

  it('does not lock out the owner when strangers fail from other addresses', async () => {
    const user = await createTestUser();
    const session = await login(user.email);
    for (const ip of ['192.0.2.1', '192.0.2.2', '192.0.2.3']) await failFrom(user.email, ip);
    expect((await login(user.email)).status).toBe(200);
    const res = await request(app)
      .post('/api/auth/refresh')
      .set('Cookie', session.headers['set-cookie']);
    expect(res.status).toBe(200);
  });

  it('locks the account after five failures, also in parallel', async () => {
    const user = await createTestUser();
    await Promise.all(Array.from({ length: 5 }, () => fail(user.email)));
    const stored = await User.findOne({ email: user.email });
    expect(stored?.isAccountLocked()).toBe(true);
  });

  it('does not hand a listed admin address to the first visitor', async () => {
    process.env.ADMIN_EMAILS = 'boss@example.com';
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Mallory', email: 'boss@example.com', password: TEST_PASSWORD });
    expect(res.status).toBe(409);
  });
});

describe('Ended sessions', () => {
  it('reject the access token at once', async () => {
    const user = await createTestUser();
    await User.updateOne({ _id: user.id }, { sessionsInvalidBefore: new Date(Date.now() + 1000) });
    expect((await tryToWrite(user.token)).status).toBe(401);
  });

  it('reject tokens of deleted accounts', async () => {
    const user = await createTestUser();
    await User.deleteOne({ _id: user.id });
    expect((await tryToWrite(user.token)).status).toBe(401);
  });
});

describe('Errors and logs', () => {
  it('never writes a password to the log', async () => {
    const lines: unknown[] = [];
    const spy = vi.spyOn(console, 'error').mockImplementation((...args) => void lines.push(...args));
    const res = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email":"a@example.com","password":"Geheim123!"');
    spy.mockRestore();
    expect(res.status).toBe(400);
    expect(JSON.stringify(lines)).not.toContain('Geheim123!');
  });

  it('records nothing for a logout or refresh without a session', async () => {
    await request(app).post('/api/auth/logout');
    await request(app).post('/api/auth/refresh');
    expect(await SecurityEvent.countDocuments()).toBe(0);
  });

  it('rejects a title made of spaces', async () => {
    const user = await createTestUser();
    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', user.authHeader)
      .send({ title: '   ' });
    expect(res.status).toBe(422);
  });
});

describe('Data integrity', () => {
  it('allows only one active sprint, also with parallel requests', async () => {
    await Sprint.init();
    const user = await createTestUser();
    const sprints = await Promise.all(
      [1, 2, 3, 4].map((n) =>
        Sprint.create({
          name: `Sprint ${n}`,
          startDate: new Date(),
          endDate: new Date(Date.now() + 86_400_000),
          owner: user.id,
        })
      )
    );
    const results = await Promise.all(
      sprints.map((s) =>
        request(app)
          .patch(`/api/sprints/${s._id}`)
          .set('Authorization', user.authHeader)
          .send({ status: 'active' })
      )
    );
    expect(results.map((r) => r.status).sort()).toEqual([200, 409, 409, 409]);
  });

  it('keeps finished sprints unchanged', async () => {
    const user = await createTestUser();
    const sprint = await Sprint.create({
      name: 'Done',
      startDate: new Date(),
      endDate: new Date(Date.now() + 86_400_000),
      status: 'completed',
      owner: user.id,
    });
    const res = await request(app)
      .patch(`/api/sprints/${sprint._id}`)
      .set('Authorization', user.authHeader)
      .send({ status: 'completed', name: 'Rewritten' });
    expect(res.status).toBe(409);
  });

  it('does not turn a regular account into the demo account', async () => {
    const user = await createTestUser({ email: 'demo@devtask-manager.app' });
    await Task.create({ title: 'Real work', owner: user.id });
    await expect(seedDemo()).rejects.toThrow(/regular account/);
    expect(await Task.countDocuments({ owner: user.id })).toBe(1);
  });
});
