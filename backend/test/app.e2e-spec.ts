import { Test, TestingModule } from '@nestjs/testing';
import { INestApplication } from '@nestjs/common';
import request from 'supertest';
import { App } from 'supertest/types';
import { configureApp } from '../src/configure-app';
import { DataSource } from 'typeorm';
import { AppModule } from './../src/app.module';

describe('AppController (e2e)', () => {
  let app: INestApplication<App>;

  beforeEach(async () => {
    const moduleFixture: TestingModule = await Test.createTestingModule({
      imports: [AppModule],
    }).compile();

    app = moduleFixture.createNestApplication();
    configureApp(app);
    await app.get(DataSource).runMigrations();
    await app.init();
  });

  it('/ (GET)', () => {
    return request(app.getHttpServer())
      .get('/')
      .expect(200)
      .expect('Nest JS is running!');
  });

  it('accepts valid task input', async () => {
    await request(app.getHttpServer())
      .post('/tasks')
      .send({ title: 'Learn TypeORM', completed: true })
      .expect(201)
      .expect(({ body }) => {
        expect(body).toMatchObject({ title: 'Learn TypeORM', completed: true });
      });
  });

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
  ])('rejects invalid input %j', async (payload) => {
    await request(app.getHttpServer()).post('/tasks').send(payload).expect(400);
  });

  afterEach(async () => {
    await app.close();
  });
});
