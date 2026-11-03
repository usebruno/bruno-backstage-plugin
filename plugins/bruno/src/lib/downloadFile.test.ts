import { downloadFile } from './downloadFile';

describe('downloadFile', () => {
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;

  afterEach(() => {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
    jest.restoreAllMocks();
  });

  it('downloads the content as a YAML file and revokes the url', async () => {
    const createObjectURL = jest.fn(() => 'blob:catalog-info');
    const revokeObjectURL = jest.fn();
    URL.createObjectURL = createObjectURL;
    URL.revokeObjectURL = revokeObjectURL;
    const clicked: HTMLAnchorElement[] = [];
    jest
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(function click(this: HTMLAnchorElement) {
        clicked.push(this);
      });

    downloadFile('catalog-info.yaml', 'kind: Bruno\n');

    const blob = (createObjectURL.mock.calls[0] as unknown[])[0] as Blob;
    expect(blob.type).toBe('application/yaml');
    expect(await blob.text()).toBe('kind: Bruno\n');
    expect(clicked).toHaveLength(1);
    expect(clicked[0].getAttribute('href')).toBe('blob:catalog-info');
    expect(clicked[0].download).toBe('catalog-info.yaml');
    expect(clicked[0].isConnected).toBe(false);
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:catalog-info');
  });
});
