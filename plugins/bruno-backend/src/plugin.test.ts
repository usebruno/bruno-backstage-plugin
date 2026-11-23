import request from 'supertest';
import {
  mockCredentials,
  mockServices,
  startTestBackend,
} from '@backstage/backend-test-utils';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { AuthorizeResult } from '@backstage/plugin-permission-common';
import { brunoPlugin } from './plugin';

jest.setTimeout(60_000);

async function start(result?: AuthorizeResult.ALLOW | AuthorizeResult.DENY) {
  const { server } = await startTestBackend({
    features: [
      brunoPlugin,
      ...(result ? [mockServices.permissions.factory({ result })] : []),
      catalogServiceMock.factory(),
      mockServices.rootConfig.factory({
        data: {
          bruno: {
            allowRuntimeWrites: true,
            schedule: { frequencySeconds: 15 },
          },
        },
      }),
    ],
  });
  return server;
}

describe('brunoPlugin', () => {
  it('serves health without authentication', async () => {
    const server = await start();
    const res = await request(server).get('/api/bruno/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('rejects invalid credentials elsewhere', async () => {
    const server = await start();
    const res = await request(server)
      .get('/api/bruno/collections')
      .set('Authorization', mockCredentials.user.invalidHeader());
    expect(res.status).toBe(401);
  });

  it('ignores credentials on the health route', async () => {
    const server = await start();
    const res = await request(server)
      .get('/api/bruno/health')
      .set('Authorization', mockCredentials.user.invalidHeader());
    expect(res.status).toBe(200);
  });

  it('wires the stores and refresh interval into the router', async () => {
    const server = await start();
    const res = await request(server)
      .get('/api/bruno/collections')
      .set('Authorization', mockCredentials.service.header());
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ collections: [], refreshSeconds: 15 });
  });

  it('accepts a user cookie on the docs route', async () => {
    const server = await start();
    const res = await request(server)
      .get('/api/bruno/entities/default/pets/docs')
      .set('Cookie', `backstage-auth=${mockCredentials.limitedUser.token()}`);
    expect(res.status).toBe(404);
    expect(res.text).toContain('No Bruno collection named default/pets.');
  });

  it('registers the bruno permissions', async () => {
    const server = await start();
    const res = await request(server)
      .get('/api/bruno/.well-known/backstage/permissions/metadata')
      .set('Authorization', mockCredentials.service.header());
    expect(res.status).toBe(200);
    expect(res.body.permissions.map((p: { name: string }) => p.name)).toEqual([
      'bruno.collection.create',
      'bruno.collection.delete',
      'bruno.link.create',
      'bruno.link.delete',
    ]);
  });

  it('enforces the permission policy', async () => {
    const server = await start(AuthorizeResult.DENY);
    const res = await request(server)
      .post('/api/bruno/collections')
      .set('Authorization', mockCredentials.user.header())
      .send({ name: 'pets', url: 'https://x/p' });
    expect(res.status).toBe(403);
    expect(res.body.error.message).toBe(
      'You are not allowed to add Bruno collections.',
    );
  });
});
