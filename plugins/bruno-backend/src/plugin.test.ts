import request from 'supertest';
import {
  mockCredentials,
  mockServices,
  startTestBackend,
} from '@backstage/backend-test-utils';
import { catalogServiceMock } from '@backstage/plugin-catalog-node/testUtils';
import { brunoPlugin } from './plugin';

jest.setTimeout(60_000);

async function start() {
  const { server } = await startTestBackend({
    features: [
      brunoPlugin,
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
});
