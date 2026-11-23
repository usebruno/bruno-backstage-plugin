import { useState } from 'react';
import { makeStyles } from '@material-ui/core/styles';
import {
  RELATION_HAS_PART,
  stringifyEntityRef,
} from '@backstage/catalog-model';
import { EmptyState, Progress, WarningPanel } from '@backstage/core-components';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { useEntity, useRelatedEntities } from '@backstage/plugin-catalog-react';
import { Tab, TabList, TabPanel, Tabs } from '@backstage/ui';
import { BrunoEntity } from '@usebruno/backstage-plugin-bruno-common';
import { BRUNO_KIND } from '@usebruno/backstage-plugin-bruno-common';
import { entityTitle } from '../../lib/brunoEntity';
import { errorMessage } from '../../lib/errorMessage';
import { brunoTranslationRef } from '../../translation';
import CollectionView from '../CollectionView';
import EntityTabRowAction from '../CollectionView/EntityTabRowAction';
import FullScreenButton from '../CollectionView/FullScreenButton';

const useStyles = makeStyles(theme => ({
  '@global': {
    // Matches the entity tab edges: the BUI container padding minus the -8px
    // margin-left on .bui-HeaderTabsWrapper in @backstage/ui's Header styles.
    '.bui-Container [data-bruno-collection-tabs]': {
      '--bruno-collection-tabs-inset': 'calc(var(--bui-space-4) - 8px)',
      '@media (min-width: 640px)': {
        '--bruno-collection-tabs-inset': 'calc(var(--bui-space-5) - 8px)',
      },
    },
    'main > article [data-bruno-collection-tabs]': {
      '--bruno-collection-tabs-inset': `${theme.spacing(2)}px`,
      [theme.breakpoints.up('sm')]: {
        '--bruno-collection-tabs-inset': `${theme.spacing(3)}px`,
      },
    },
    '[data-bruno-collection-tabs]': {
      paddingInlineEnd: 'var(--bruno-collection-tabs-inset)',
    },
    '[data-bruno-collection-tabs] .bui-TabList': {
      paddingInlineStart: 'var(--bruno-collection-tabs-inset)',
    },
  },
  tabsRow: {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: theme.spacing(1),
  },
  tabPanel: {
    paddingTop: theme.spacing(1.5),
    paddingInline: 0,
  },
}));

const ApiCollections: React.FC = () => {
  const { t } = useTranslationRef(brunoTranslationRef);
  const classes = useStyles();
  const { entity } = useEntity();
  const { loading, entities, error } = useRelatedEntities(entity, {
    type: RELATION_HAS_PART,
    kind: BRUNO_KIND,
  });
  const [selectedEntityRef, setSelectedEntityRef] = useState<string>();
  const [fullScreen, setFullScreen] = useState(false);

  if (loading) {
    return <Progress />;
  }
  if (error) {
    return (
      <WarningPanel
        severity="error"
        title={t('apiCollections.loadError')}
        message={errorMessage(error)}
      />
    );
  }
  const collections = (entities ?? []) as BrunoEntity[];
  if (collections.length === 0) {
    return (
      <EmptyState
        missing="data"
        title={t('apiCollections.emptyState.title')}
        description={t('apiCollections.emptyState.description')}
      />
    );
  }
  if (collections.length === 1) {
    return <CollectionView entity={collections[0]} parentEntity={entity} />;
  }

  const selected =
    collections.find(c => stringifyEntityRef(c) === selectedEntityRef) ??
    collections[0];

  return (
    <Tabs
      selectedKey={stringifyEntityRef(selected)}
      onSelectionChange={key => setSelectedEntityRef(String(key))}
    >
      <div className={classes.tabsRow} data-bruno-collection-tabs>
        <TabList aria-label={t('apiCollections.tabsLabel')}>
          {collections.map(collection => (
            <Tab
              key={stringifyEntityRef(collection)}
              id={stringifyEntityRef(collection)}
              data-testid={`bruno-api-collections-tab-${collection.metadata.name}`}
            >
              {entityTitle(collection)}
            </Tab>
          ))}
        </TabList>
        {selected.spec?.definition && (
          <EntityTabRowAction inert={fullScreen}>
            <FullScreenButton onClick={() => setFullScreen(true)} />
          </EntityTabRowAction>
        )}
      </div>
      {collections.map(collection => (
        <TabPanel
          key={stringifyEntityRef(collection)}
          id={stringifyEntityRef(collection)}
          className={classes.tabPanel}
        >
          <CollectionView
            entity={collection}
            parentEntity={entity}
            showFullScreenButton={false}
            fullScreen={fullScreen && collection === selected}
            onFullScreenChange={setFullScreen}
          />
        </TabPanel>
      ))}
    </Tabs>
  );
};

export default ApiCollections;
