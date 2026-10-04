import { createLazyTable, StoreClient } from './lazyTable';

function client(hasTable: jest.Mock) {
  return { schema: { hasTable } } as unknown as StoreClient;
}

describe('createLazyTable', () => {
  it('creates the table once and remembers it exists', async () => {
    const hasTable = jest.fn();
    const create = jest.fn().mockResolvedValue(undefined);
    const table = createLazyTable(client(hasTable), 't', create);

    await Promise.all([table.ensure(), table.ensure()]);
    await table.ensure();
    expect(create).toHaveBeenCalledTimes(1);
    await expect(table.exists()).resolves.toBe(true);
    expect(hasTable).not.toHaveBeenCalled();
  });

  it('retries creation after a failure', async () => {
    const create = jest
      .fn()
      .mockRejectedValueOnce(new Error('boom'))
      .mockResolvedValueOnce(undefined);
    const table = createLazyTable(client(jest.fn()), 't', create);

    await expect(table.ensure()).rejects.toThrow('boom');
    await expect(table.ensure()).resolves.toBeUndefined();
    expect(create).toHaveBeenCalledTimes(2);
  });

  it('checks the schema until the table is known to exist', async () => {
    const hasTable = jest
      .fn()
      .mockResolvedValueOnce(false)
      .mockResolvedValueOnce(true);
    const table = createLazyTable(client(hasTable), 't', jest.fn());

    await expect(table.exists()).resolves.toBe(false);
    await expect(table.exists()).resolves.toBe(true);
    await expect(table.exists()).resolves.toBe(true);
    expect(hasTable).toHaveBeenCalledTimes(2);
    expect(hasTable).toHaveBeenCalledWith('t');
  });
});
