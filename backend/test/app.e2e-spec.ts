import type { INestApplication } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'node:crypto';
import request from 'supertest';
import type { App } from 'supertest/types';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { configureApp } from '../src/configure-app';

describe('Task Manager API', () => {
  let app: INestApplication<App>;
  let ownerHeader: string;
  let otherHeader: string;
  let ownerId: number;
  const owner = {
    email: `OWNER-${randomUUID()}@example.com`,
    password: 'correct horse battery staple',
  };
  const other = { ...owner, email: `other-${randomUUID()}@example.com` };
  const api = () => request(app.getHttpServer());

  async function signIn(credentials: typeof owner) {
    const response = await api()
      .post('/auth/login')
      .send(credentials)
      .expect(200);
    return `Bearer ${(response.body as { accessToken: string }).accessToken}`;
  }

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();
    app = module.createNestApplication();
    configureApp(app);
    await app.get(DataSource).runMigrations();
    await app.init();
    const response = await api().post('/auth/register').send(owner).expect(201);
    expect(response.body).toMatchObject({ email: owner.email.toLowerCase() });
    expect(response.body).not.toHaveProperty('passwordHash');
    ownerId = (response.body as { id: number }).id;
    await api().post('/auth/register').send(other).expect(201);
    ownerHeader = await signIn(owner);
    otherHeader = await signIn(other);
  }, 15000);

  afterAll(async () => {
    if (app) {
      try {
        await app
          .get(DataSource)
          .query('DELETE FROM "users" WHERE email IN ($1, $2)', [
            owner.email.toLowerCase(),
            other.email,
          ]);
      } finally {
        await app.close();
      }
    }
  });

  it('serves the root and OpenAPI document', async () => {
    await api().get('/').expect(200).expect('Nest JS is running!');
    await api().get('/docs-json').expect(200);
  });

  it('returns the authenticated profile without its hash', async () => {
    const response = await api()
      .get('/auth/me')
      .set('Authorization', ownerHeader)
      .expect(200);
    expect(response.body).toMatchObject({
      id: ownerId,
      email: owner.email.toLowerCase(),
    });
    expect(response.body).not.toHaveProperty('passwordHash');
  });

  it('rejects duplicate normalized email and incorrect credentials', async () => {
    await api()
      .post('/auth/register')
      .send({ ...owner, email: owner.email.toLowerCase() })
      .expect(409);
    await api()
      .post('/auth/login')
      .send({ ...owner, password: 'an incorrect password' })
      .expect(401);
    await api()
      .post('/auth/login')
      .send({ ...owner, email: 'unknown@example.com' })
      .expect(401);
  });

  it.each([
    { email: 'bad', password: 'long enough password' },
    { email: null, password: 'short' },
    { email: 'a@example.com', password: 'short' },
  ])('rejects invalid credentials %j', async (payload) => {
    await api().post('/auth/register').send(payload).expect(400);
  });

  it('guards task routes and rejects invalid and expired tokens', async () => {
    await api().get('/tasks').expect(401);
    await api().get('/tasks/1').expect(401);
    await api().post('/tasks').send({ title: 'A task' }).expect(401);
    await api().patch('/tasks/1').send({ completed: true }).expect(401);
    await api().delete('/tasks/1').expect(401);
    await api()
      .get('/auth/me')
      .set('Authorization', 'Bearer invalid')
      .expect(401);
    const expired = app
      .get(JwtService)
      .sign({ sub: ownerId }, { expiresIn: -1 });
    await api()
      .get('/tasks')
      .set('Authorization', `Bearer ${expired}`)
      .expect(401);
  });

  it('supports CRUD and hides tasks from other users', async () => {
    const response = await api()
      .post('/tasks')
      .set('Authorization', ownerHeader)
      .send({ title: 'Learn TypeORM' })
      .expect(201);
    const task = response.body as {
      id: number;
      createdAt: string;
      updatedAt: string;
    };
    expect(task).toMatchObject({
      title: 'Learn TypeORM',
      completed: false,
      ownerId,
    });
    expect(Date.parse(task.createdAt)).toBeLessThanOrEqual(
      Date.parse(task.updatedAt),
    );
    const path = `/tasks/${task.id}`;
    await api()
      .get(path)
      .set('Authorization', ownerHeader)
      .expect(200)
      .expect(task);
    await api()
      .get('/tasks')
      .set('Authorization', ownerHeader)
      .expect(200)
      .expect([task]);
    await api()
      .get('/tasks')
      .set('Authorization', otherHeader)
      .expect(200)
      .expect([]);
    await api().get(path).set('Authorization', otherHeader).expect(404);
    await api()
      .patch(path)
      .set('Authorization', otherHeader)
      .send({ completed: true })
      .expect(404);
    await api().delete(path).set('Authorization', otherHeader).expect(404);
    await api()
      .patch(path)
      .set('Authorization', ownerHeader)
      .send({ title: null })
      .expect(400);
    await api()
      .patch(path)
      .set('Authorization', ownerHeader)
      .send({ completed: null })
      .expect(400);
    const updated = await api()
      .patch(path)
      .set('Authorization', ownerHeader)
      .send({ completed: true })
      .expect(200);
    expect(updated.body).toMatchObject({ completed: true });
    await api()
      .delete(path)
      .set('Authorization', ownerHeader)
      .expect(200)
      .expect(updated.body as object);
    await api().get(path).set('Authorization', ownerHeader).expect(404);
  });

  it.each(['abc', '1.5', '0', '-1', '2147483648'])(
    'rejects invalid task ID %s',
    async (id) => {
      await api()
        .get(`/tasks/${id}`)
        .set('Authorization', ownerHeader)
        .expect(400);
    },
  );

  it.each([
    {},
    { title: '' },
    { title: '  ' },
    { title: null },
    { title: 1 },
    { title: 'x'.repeat(121) },
    { title: 'valid', completed: null },
    { title: 'valid', completed: 'true' },
    { title: 'valid', ownerId: 2 },
  ])('rejects invalid task input %j', async (payload) => {
    await api()
      .post('/tasks')
      .set('Authorization', ownerHeader)
      .send(payload)
      .expect(400);
  });
});
