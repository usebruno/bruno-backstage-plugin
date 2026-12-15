import { Content, Header, InfoCard } from '@backstage/core-components';
import { usePermission } from '@backstage/plugin-permission-react';
import {
  Grid,
  Step,
  StepContent,
  StepLabel,
  Stepper,
  Typography,
} from '@material-ui/core';
import { useState } from 'react';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import {
  brunoCollectionCreatePermission,
  CollectionManifest,
} from '@usebruno/backstage-plugin-common';
import CollectionUrlInput from './CollectionUrlInput';
import CollectionMetaFields from './CollectionMetaFields';
import EntityCreation from './EntityCreation';
import IngestionFlowPicker from './IngestionFlowPicker';
import CreationReview, { CreationOutcome } from './CreationReview';
import useCollectionDetails from '../../hooks/useCollectionDetails';
import useRuntimeWritesEnabled from '../../hooks/useRuntimeWritesEnabled';
import { INGESTION_FLOW, INGESTION_FLOW_KEYS } from '../../constants';
import { brunoTranslationRef } from '../../translation';

const BRUNO_BACKSTAGE_DOC_URL =
  'https://docs.usebruno.com/integrations/backstage/overview';

const AddBrunoEntityPage: React.FC = () => {
  const { t } = useTranslationRef(brunoTranslationRef);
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
                        <Typography
                          variant="caption"
                          data-testid="bruno-add-step-url-summary"
                        >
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
                        <Typography
                          variant="caption"
                          data-testid="bruno-add-step-describe-summary"
                        >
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
                      data-testid="bruno-add-step-register"
                      optional={
                        activeStep > 2 && (
                          <Typography
                            variant="caption"
                            data-testid="bruno-add-step-register-summary"
                          >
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
                  <StepLabel data-testid="bruno-add-step-create">
                    {t(
                      `addCollectionPage.ingestionFlowSteps.${INGESTION_FLOW_KEYS[ingestionFlow]}`,
                    )}
                  </StepLabel>
                  <StepContent>
                    {collectionUrl && (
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
                    )}
                  </StepContent>
                </Step>

                <Step>
                  <StepLabel data-testid="bruno-add-step-review">
                    {t('addCollectionPage.steps.review')}
                  </StepLabel>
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
                link: BRUNO_BACKSTAGE_DOC_URL,
              }}
            >
              <Typography variant="body2" paragraph>
                {t('addCollectionPage.intro.description', {
                  entity: (
                    <strong>{t('addCollectionPage.intro.entity')}</strong>
                  ),
                })}
              </Typography>
              <Typography component="h4" variant="h6">
                {t('addCollectionPage.intro.connectApisTitle')}
              </Typography>
              <Typography variant="body2" paragraph>
                {t('addCollectionPage.intro.connectApisDescription')}
              </Typography>
              <Typography component="h4" variant="h6">
                {t('addCollectionPage.intro.apiDocsTitle')}
              </Typography>
              <Typography variant="body2" paragraph>
                {t('addCollectionPage.intro.apiDocsDescription')}
              </Typography>
              <Typography component="h4" variant="h6">
                {t('addCollectionPage.intro.openInBrunoTitle')}
              </Typography>
              <Typography variant="body2" paragraph>
                {t('addCollectionPage.intro.openInBrunoDescription')}
              </Typography>
              <Typography component="h4" variant="h6">
                {t('addCollectionPage.intro.ownershipTitle')}
              </Typography>
              <Typography variant="body2" paragraph>
                {t('addCollectionPage.intro.ownershipDescription')}
              </Typography>
            </InfoCard>
          </Grid>
        </Grid>
      </Content>
    </>
  );
};

export default AddBrunoEntityPage;
