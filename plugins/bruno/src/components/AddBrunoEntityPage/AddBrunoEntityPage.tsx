import { Content, Header, InfoCard } from '@backstage/core-components';
import { usePermission } from '@backstage/plugin-permission-react';
import {
  Chip,
  Grid,
  makeStyles,
  Step,
  StepContent,
  StepLabel,
  Stepper,
  Typography,
} from '@material-ui/core';
import { useState } from 'react';
import {
  configApiRef,
  useApiHolder,
  useTranslationRef,
} from '@backstage/frontend-plugin-api';
import {
  brunoCollectionCreatePermission,
  CollectionManifest,
} from '@usebruno/backstage-plugin-bruno-common';
import CollectionUrlInput from './CollectionUrlInput';
import CollectionMetaFields from './CollectionMetaFields';
import EntityCreation from './EntityCreation';
import IngestionFlowPicker from './IngestionFlowPicker';
import CreationReview, { CreationOutcome } from './CreationReview';
import useCollectionDetails from '../../hooks/useCollectionDetails';
import { useRuntimeWritesEnabled } from '../../hooks/useRuntimeWritesEnabled';
import { INGESTION_FLOW, INGESTION_FLOW_KEYS } from '../../constants';
import { brunoTranslationRef } from '../../translation';

const useStyles = makeStyles(theme => ({
  chip: {
    marginLeft: theme.spacing(1),
    marginBottom: 0,
  },
}));

const AddBrunoEntityPage: React.FC = () => {
  const classes = useStyles();
  const { t } = useTranslationRef(brunoTranslationRef);
  const appTitle =
    useApiHolder().get(configApiRef)?.getOptionalString('app.title') ??
    'Backstage';
  const [collectionUrl, setCollectionUrl] = useState<string | null>(null);
  const [collectionManifest, setCollectionManifest] =
    useState<CollectionManifest | null>(null);

  const [ingestionFlow, setIngestionFlow] = useState<INGESTION_FLOW>(
    'PULL_REQUEST_CREATION',
  );

  const [activeStep, setActiveStep] = useState(0);
  const [outcome, setOutcome] = useState<CreationOutcome | null>(null);
  const [attempt, setAttempt] = useState(0);
  const collectionDetails = useCollectionDetails(
    collectionManifest,
    collectionUrl,
  );

  const { allowed: allowedCreatingEntity } = usePermission({
    permission: brunoCollectionCreatePermission,
  });

  const isRuntimeWritesAllowed = useRuntimeWritesEnabled();

  const canUserDecideIngestionFlow =
    isRuntimeWritesAllowed && allowedCreatingEntity;
  const entityCreationStep = canUserDecideIngestionFlow ? 3 : 2;

  const ingestionFlowLabel = t(
    `addCollectionPage.ingestionFlows.${INGESTION_FLOW_KEYS[ingestionFlow]}`,
  );

  const complete = (result: CreationOutcome) => {
    setOutcome(result);
    setActiveStep(entityCreationStep + 1);
  };

  const startOver = () => {
    setCollectionUrl(null);
    setCollectionManifest(null);
    collectionDetails.reset();
    setIngestionFlow('PULL_REQUEST_CREATION');
    setOutcome(null);
    setActiveStep(0);
    setAttempt(value => value + 1);
  };

  return (
    <>
      <Header title={t('addCollectionPage.title')} />
      <Content>
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <InfoCard>
              <Stepper
                key={attempt}
                activeStep={activeStep}
                orientation="vertical"
              >
                <Step>
                  <StepLabel
                    optional={
                      activeStep > 0 && (
                        <Typography variant="caption">
                          {collectionUrl}
                        </Typography>
                      )
                    }
                  >
                    {t('addCollectionPage.steps.enterUrl')}
                  </StepLabel>
                  <StepContent>
                    <CollectionUrlInput
                      collectionUrl={collectionUrl}
                      setCollectionUrl={setCollectionUrl}
                      setCollectionManifest={setCollectionManifest}
                      onNext={() => setActiveStep(1)}
                    />
                  </StepContent>
                </Step>
                <Step>
                  <StepLabel
                    optional={
                      activeStep > 1 && (
                        <Typography variant="caption">
                          {`${collectionDetails.title} (${collectionDetails.name})`}
                        </Typography>
                      )
                    }
                  >
                    {t('addCollectionPage.steps.describe')}
                  </StepLabel>
                  <StepContent>
                    <CollectionMetaFields
                      collectionDetails={collectionDetails}
                      onBack={() => setActiveStep(0)}
                      onNext={() => setActiveStep(2)}
                    />
                  </StepContent>
                </Step>

                {canUserDecideIngestionFlow && (
                  <Step>
                    <StepLabel
                      optional={
                        activeStep > 2 && (
                          <Typography variant="caption">
                            {ingestionFlowLabel}
                          </Typography>
                        )
                      }
                    >
                      {t('addCollectionPage.steps.register')}
                    </StepLabel>
                    <StepContent>
                      <IngestionFlowPicker
                        ingestionFlow={ingestionFlow}
                        setIngestionFlow={setIngestionFlow}
                        onBack={() => setActiveStep(1)}
                        onNext={() => setActiveStep(3)}
                      />
                    </StepContent>
                  </Step>
                )}

                <Step>
                  <StepLabel>{ingestionFlowLabel}</StepLabel>
                  <StepContent>
                    <EntityCreation
                      collectionUrl={collectionUrl}
                      collectionDetails={collectionDetails}
                      ingestionFlow={ingestionFlow}
                      onBack={() => setActiveStep(entityCreationStep - 1)}
                      onPullRequestCreated={pullRequest =>
                        complete({ kind: 'pullRequest', pullRequest })
                      }
                      onEntityCreated={entity =>
                        complete({ kind: 'entity', entity })
                      }
                    />
                  </StepContent>
                </Step>

                <Step>
                  <StepLabel>{t('addCollectionPage.steps.review')}</StepLabel>
                  <StepContent>
                    {outcome && (
                      <CreationReview
                        outcome={outcome}
                        onStartOver={startOver}
                      />
                    )}
                  </StepContent>
                </Step>
              </Stepper>
            </InfoCard>
          </Grid>
          <Grid item xs={12} md={6}>
            <InfoCard
              title={t('addCollectionPage.intro.title')}
              titleTypographyProps={{ component: 'h3' }}
              deepLink={{
                title: t('addCollectionPage.intro.learnMore'),
                link: 'https://docs.usebruno.com/',
              }}
            >
              <Typography variant="body2" paragraph>
                {t('addCollectionPage.intro.description', { appTitle })}
              </Typography>
              <Typography component="h4" variant="h6">
                {t('addCollectionPage.intro.linkTitle')}
              </Typography>
              <Typography variant="subtitle2" color="textSecondary" paragraph>
                {t('addCollectionPage.intro.example', {
                  url: (
                    <code>
                      https://github.com/owner/repo/tree/main/collection
                    </code>
                  ),
                })}
              </Typography>
              <Typography variant="body2" paragraph>
                {t('addCollectionPage.intro.linkDescription', {
                  brunoJson: <code>bruno.json</code>,
                  openCollection: <code>opencollection.yml</code>,
                })}
              </Typography>
              <Typography component="h4" variant="h6">
                {t('addCollectionPage.intro.pullRequestTitle')}
              </Typography>
              <Typography variant="body2" paragraph>
                {t('addCollectionPage.intro.pullRequestDescription', {
                  catalogInfo: <code>catalog-info.yaml</code>,
                  appTitle,
                })}
              </Typography>
              {isRuntimeWritesAllowed && (
                <>
                  <Typography component="h4" variant="h6">
                    {t('addCollectionPage.intro.directTitle')}
                    <Chip
                      label={t('addCollectionPage.intro.directChip')}
                      variant="outlined"
                      size="small"
                      className={classes.chip}
                    />
                  </Typography>
                  <Typography variant="body2" paragraph>
                    {t('addCollectionPage.intro.directDescription', {
                      appTitle,
                    })}
                  </Typography>
                </>
              )}
            </InfoCard>
          </Grid>
        </Grid>
      </Content>
    </>
  );
};

export default AddBrunoEntityPage;
