import { readPullRequestFields } from './request';

const body = {
  collectionUrl: 'https://github.com/o/r/tree/main/pets',
  token: 'secret',
  owner: 'group:default/team',
  partOf: ['orders'],
  filename: 'catalog-info.yaml',
  pullRequest: { title: 'Add pets', description: 'Body' },
};

describe('readPullRequestFields', () => {
  it('reads and normalises the fields', () => {
    expect(readPullRequestFields(body)).toEqual({
      ...body,
      partOf: ['api:default/orders'],
    });
  });

  it('defaults an absent description to empty', () => {
    expect(
      readPullRequestFields({ ...body, pullRequest: { title: 'Add pets' } })
        .pullRequest.description,
    ).toBe('');
  });

  it.each([
    ['a missing url', { collectionUrl: undefined }],
    ['an invalid url', { collectionUrl: 'not a url' }],
    ['a non-http url', { collectionUrl: 'ftp://x/o/r' }],
    ['a missing token', { token: ' ' }],
    ['a path as file name', { filename: 'dir/catalog-info.yaml' }],
    ['a non-yaml file name', { filename: 'catalog-info.json' }],
    ['a missing PR title', { pullRequest: { title: '' } }],
    ['a long PR title', { pullRequest: { title: 'x'.repeat(256) } }],
    [
      'a non-text description',
      { pullRequest: { title: 'Add', description: 5 } },
    ],
    ['an invalid owner', { owner: 'kind:' }],
    ['a non-list partOf', { partOf: 'orders' }],
  ])('rejects %s', (_label, override) => {
    expect(() => readPullRequestFields({ ...body, ...override })).toThrow(
      expect.objectContaining({ name: 'InputError' }),
    );
  });

  it('rejects a missing body and a missing pull request', () => {
    expect(() => readPullRequestFields(undefined)).toThrow(
      expect.objectContaining({ name: 'InputError' }),
    );
    expect(() =>
      readPullRequestFields({ ...body, pullRequest: undefined }),
    ).toThrow(
      expect.objectContaining({ message: '`pullRequest.title` is required.' }),
    );
  });
});
