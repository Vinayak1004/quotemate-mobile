import request from 'supertest';
import type { INestApplication } from '@nestjs/common';
import { createTestApp, resetDb } from './helpers';
import type { PrismaService } from '../src/prisma/prisma.service';

describe('Auth flow (e2e)', () => {
  let app: INestApplication;
  let prisma: PrismaService;

  beforeAll(async () => {
    ({ app, prisma } = await createTestApp());
  });
  beforeEach(() => resetDb(prisma));
  afterAll(() => app.close());

  it('signup → login → /users/me → refresh → logout', async () => {
    const signup = await request(app.getHttpServer())
      .post('/v1/auth/signup')
      .send({
        fullName: 'Alice Tester',
        email: 'alice@example.com',
        password: 'Sup3rSecret!',
        organizationName: 'Alice Co',
        country: 'US',
        currency: 'USD',
      });
    expect(signup.status).toBe(201);
    expect(signup.body.accessToken).toBeDefined();
    expect(signup.body.orgs[0]).toMatchObject({ name: 'Alice Co', role: 'OWNER' });

    const refreshCookie = signup.headers['set-cookie'].find((c: string) =>
      c.startsWith('qm_refresh='),
    );
    expect(refreshCookie).toBeDefined();

    // /users/me with access token
    const meRes = await request(app.getHttpServer())
      .get('/v1/users/me')
      .set('Authorization', `Bearer ${signup.body.accessToken}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.email).toBe('alice@example.com');

    // refresh via cookie
    const refresh = await request(app.getHttpServer())
      .post('/v1/auth/refresh')
      .set('Cookie', refreshCookie!);
    expect(refresh.status).toBe(200);
    expect(refresh.body.accessToken).toBeDefined();

    // Old refresh cookie should now be invalid (rotation)
    const reused = await request(app.getHttpServer())
      .post('/v1/auth/refresh')
      .set('Cookie', refreshCookie!);
    expect(reused.status).toBe(401);

    // Login again, then logout, then attempt refresh → 401
    const login = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ email: 'alice@example.com', password: 'Sup3rSecret!' });
    expect(login.status).toBe(200);
    const loginCookie = login.headers['set-cookie'].find((c: string) =>
      c.startsWith('qm_refresh='),
    )!;
    const logout = await request(app.getHttpServer())
      .post('/v1/auth/logout')
      .set('Cookie', loginCookie);
    expect(logout.status).toBe(204);

    const afterLogout = await request(app.getHttpServer())
      .post('/v1/auth/refresh')
      .set('Cookie', loginCookie);
    expect(afterLogout.status).toBe(401);
  });

  it('rejects invalid credentials', async () => {
    await request(app.getHttpServer())
      .post('/v1/auth/signup')
      .send({
        fullName: 'Bob',
        email: 'bob@example.com',
        password: 'BobsPassword1!',
        organizationName: 'Bob LLC',
        country: 'US',
        currency: 'USD',
      });
    const bad = await request(app.getHttpServer())
      .post('/v1/auth/login')
      .send({ email: 'bob@example.com', password: 'wrong' });
    expect(bad.status).toBe(401);
  });

  it('blocks duplicate signup', async () => {
    const payload = {
      fullName: 'Eve',
      email: 'eve@example.com',
      password: 'EvesPassword1!',
      organizationName: 'Eve Inc',
      country: 'US',
      currency: 'USD',
    };
    const first = await request(app.getHttpServer()).post('/v1/auth/signup').send(payload);
    expect(first.status).toBe(201);
    const second = await request(app.getHttpServer()).post('/v1/auth/signup').send(payload);
    expect(second.status).toBe(409);
  });
});
