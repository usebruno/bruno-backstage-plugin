import { ReactNode } from 'react';
import { Entity } from '@backstage/catalog-model';

export const uiMock = () => ({
  Cell: ({ children }: { children: ReactNode }) => (
    <div data-testid="cell">{children}</div>
  ),
  CellText: ({ title }: { title: string }) => (
    <div data-testid="cell">{title}</div>
  ),
});

export const entityRefLinkMock = ({
  entityRef,
  defaultKind,
}: {
  entityRef: Entity;
  defaultKind?: string;
}) => <span data-default-kind={defaultKind}>{entityRef.metadata.name}</span>;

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
    createEntityRefColumn: ({ defaultKind }: { defaultKind?: string }) => ({
      ...factoryColumn('name'),
      isRowHeader: true,
      cell: (entityRef: Entity) =>
        entityRefLinkMock({ entityRef, defaultKind }),
    }),
    createOwnerColumn: () => factoryColumn('owner'),
    createSpecLifecycleColumn: () => factoryColumn('lifecycle'),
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
