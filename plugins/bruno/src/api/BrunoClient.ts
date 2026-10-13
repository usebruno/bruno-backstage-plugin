import { DiscoveryApi, FetchApi } from '@backstage/frontend-plugin-api';
import { InputError, ResponseError } from '@backstage/errors';
import { BRUNO_PLUGIN_ID } from '@usebruno/backstage-plugin-bruno-common';
import { BrunoApi } from './BrunoApi';
import {
  AddCollectionRequest,
  AddCollectionResponse,
  DeleteCollectionResponse,
  LinkApisRequest,
  LinkApisResponse,
  ListCollectionsResponse,
  ProbeCollectionResponse,
  UnlinkApiRequest,
  UnlinkApiResponse,
  UpdateCollectionRequest,
  UpdateCollectionResponse,
} from '@usebruno/backstage-plugin-bruno-common';

export class BrunoClient implements BrunoApi {
  private readonly discoveryApi: DiscoveryApi;
  private readonly fetchApi: FetchApi;

  constructor(options: { discoveryApi: DiscoveryApi; fetchApi: FetchApi }) {
    this.discoveryApi = options.discoveryApi;
    this.fetchApi = options.fetchApi;
  }

  private async baseUrl(): Promise<string> {
    return this.discoveryApi.getBaseUrl(BRUNO_PLUGIN_ID);
  }

  async probeCollection(url: string): Promise<ProbeCollectionResponse> {
    const collectionUrl = url.trim();
    if (!collectionUrl) {
      throw new InputError('A collection url is required.');
    }

    const base = await this.baseUrl();

    const response = await this.fetchApi.fetch(`${base}/collections/probe`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ url: collectionUrl }),
    });

    if (response.status === 400) {
      const body = await response
        .clone()
        .json()
        .catch(() => undefined);
      if (body?.found !== false || body.reason !== 'unreadable') {
        throw await ResponseError.fromResponse(response);
      }
      return body;
    }

    if (!response.ok) {
      throw await ResponseError.fromResponse(response);
    }

    const body = await response.json();

    return body as ProbeCollectionResponse;
  }

  async listCollections(): Promise<ListCollectionsResponse> {
    const base = await this.baseUrl();
    const response = await this.fetchApi.fetch(`${base}/collections`, {
      method: 'GET',
    });

    if (!response.ok) {
      throw await ResponseError.fromResponse(response);
    }

    const body = await response.json();

    return body;
  }

  async addCollection(
    request: AddCollectionRequest,
  ): Promise<AddCollectionResponse> {
    const base = await this.baseUrl();
    const response = await this.fetchApi.fetch(`${base}/collections`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw await ResponseError.fromResponse(response);
    }

    return await response.json();
  }

  async deleteCollection(name: string): Promise<DeleteCollectionResponse> {
    const base = await this.baseUrl();
    const response = await this.fetchApi.fetch(
      `${base}/collections/${encodeURIComponent(name)}`,
      {
        method: 'DELETE',
      },
    );

    if (!response.ok) {
      throw await ResponseError.fromResponse(response);
    }

    return await response.json();
  }

  async updateCollection(
    name: string,
    request: UpdateCollectionRequest,
  ): Promise<UpdateCollectionResponse> {
    const base = await this.baseUrl();
    const response = await this.fetchApi.fetch(
      `${base}/collections/${encodeURIComponent(name)}/update`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(request),
      },
    );

    if (!response.ok) {
      throw await ResponseError.fromResponse(response);
    }

    return await response.json();
  }

  async linkApis(request: LinkApisRequest): Promise<LinkApisResponse> {
    const base = await this.baseUrl();
    const response = await this.fetchApi.fetch(`${base}/links`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(request),
    });

    if (!response.ok) {
      throw await ResponseError.fromResponse(response);
    }

    return await response.json();
  }

  async unlinkApi(request: UnlinkApiRequest): Promise<UnlinkApiResponse> {
    const base = await this.baseUrl();
    const urlSearchParams = new URLSearchParams();
    urlSearchParams.append('collection', request.collectionRef);
    urlSearchParams.append('api', request.apiRef);
    const response = await this.fetchApi.fetch(
      `${base}/links?${urlSearchParams.toString()}`,
      {
        method: 'DELETE',
      },
    );

    if (!response.ok) {
      throw await ResponseError.fromResponse(response);
    }

    return response.json();
  }

  async getDocsUrl(
    namespace: string,
    name: string,
    theme?: 'light' | 'dark',
  ): Promise<string> {
    const base = await this.baseUrl();
    const path = `/entities/${encodeURIComponent(
      namespace,
    )}/${encodeURIComponent(name)}/docs`;
    return theme ? `${base}${path}?theme=${theme}` : `${base}${path}`;
  }
}
