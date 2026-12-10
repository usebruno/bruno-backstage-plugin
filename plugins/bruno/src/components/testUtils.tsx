import { ReactNode } from 'react';
import { Entity } from '@backstage/catalog-model';

export const uiMock = () => ({
  ...jest.requireActual('@backstage/ui'),
  Cell: ({ children }: { children: ReactNode }) => (
    <div data-testid="cell">{children}</div>
  ),
  CellText: ({ title }: { title: string }) => (
    <div data-testid="cell">{title}</div>
  ),
});

export const makeEntity = (
  kind: string,
  metadata: object = {},
  spec: object = {},
): Entity => ({
  apiVersion: 'v1',
  kind,
  metadata: { name: 'thing', ...metadata },
  spec,
});

const factoryColumn = (id: string) => ({
  id,
  label: id,
  isSortable: true,
  header: () => null,
  cell: () => null,
});

export const catalogReactAlphaMock = (
  relationCard: (props: unknown) => void,
) => ({
  EntityRelationCard: (props: unknown) => {
    relationCard(props);
    return null;
  },
  entityDataTableColumns: {
    createEntityRefColumn: (options: { defaultKind?: string }) =>
      jest
        .requireActual('@backstage/plugin-catalog-react/alpha')
        .entityDataTableColumns.createEntityRefColumn(options),
    createOwnerColumn: () => factoryColumn('owner'),
    createSpecLifecycleColumn: () => factoryColumn('lifecycle'),
    createSpecTypeColumn: () =>
      jest
        .requireActual('@backstage/plugin-catalog-react/alpha')
        .entityDataTableColumns.createSpecTypeColumn(),
    createMetadataDescriptionColumn: () =>
      jest
        .requireActual('@backstage/plugin-catalog-react/alpha')
        .entityDataTableColumns.createMetadataDescriptionColumn(),
  },
});

let translationApi: any;

export const frontendPluginApiMock = () => ({
  ...jest.requireActual('@backstage/frontend-plugin-api'),
  useTranslationRef: (ref: unknown) => {
    translationApi ??= jest
      .requireActual('@backstage/frontend-test-utils')
      .mockApis.translation();
    return translationApi.getTranslation(ref);
  },
});
