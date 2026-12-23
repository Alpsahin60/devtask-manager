import { describe, expect, it } from 'vitest';
import request from 'supertest';
import { buildTestApp } from './testApp';
import { createTestUser } from './helpers';

const app = buildTestApp();

describe('Task updates', () => {
  it('changes only the fields that were sent', async () => {
    const user = await createTestUser();
    const created = await request(app)
      .post('/api/tasks')
      .set('Authorization', user.authHeader)
      .send({ title: 'Release', status: 'in-progress', priority: 'high' });

    const moved = await request(app)
      .patch(`/api/tasks/${created.body.data._id}`)
      .set('Authorization', user.authHeader)
      .send({ status: 'done' });
    expect(moved.body.data).toMatchObject({ title: 'Release', status: 'done', priority: 'high' });

    const renamed = await request(app)
      .patch(`/api/tasks/${created.body.data._id}`)
      .set('Authorization', user.authHeader)
      .send({ title: 'Release 1.1' });
    expect(renamed.body.data).toMatchObject({ title: 'Release 1.1', status: 'done', priority: 'high' });
  });

  it('applies defaults only when a task is created', async () => {
    const user = await createTestUser();
    const res = await request(app)
      .post('/api/tasks')
      .set('Authorization', user.authHeader)
      .send({ title: 'Plain' });
    expect(res.body.data).toMatchObject({ status: 'todo', priority: 'medium' });
  });
});
