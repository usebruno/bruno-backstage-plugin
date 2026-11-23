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
import {
  INGESTION_FLOW,
  IngestionFlowStepLabel,
  IngestionFlowText,
} from '../../constants';

const STEPS = [
  'Enter the collection URL',
  'Describe the Bruno Entity',
  'Choose how to add',
  'Finish',
] as const;

const AddBrunoEntityPage: React.FC = () => {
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
      <Header title="Add Bruno Collection" />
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
                    {STEPS[0]}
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
                    {STEPS[1]}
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
                            {IngestionFlowText[ingestionFlow]}
                          </Typography>
                        )
                      }
                    >
                      {STEPS[2]}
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
                  <StepLabel>{IngestionFlowStepLabel[ingestionFlow]}</StepLabel>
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
                  <StepLabel>{STEPS[3]}</StepLabel>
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
              title="Register a Bruno collection"
              titleTypographyProps={{ component: 'h3' }}
              deepLink={{
                title: 'Learn more about Bruno Entities',
                link: 'https://docs.usebruno.com/backstage/',
              }}
            >
              <Typography variant="body2" paragraph>
                Add your Bruno collection to the Backstage Catalog as a
                dedicated <strong>Bruno entity</strong>. .
              </Typography>
              <Typography component="h4" variant="h6">
                1. Enter your collection URL
              </Typography>
              <Typography variant="body2" paragraph>
                Provide the URL of the folder containing your Bruno collection.
                We'll validate the URL and look for a <code>bruno.json</code> or{' '}
                <code>opencollection.yml</code> file to identify your
                collection.
              </Typography>
              <Typography component="h4" variant="h6">
                2. Enter entity details
              </Typography>
              <Typography variant="body2" paragraph>
                We'll use your collection information to prefill the entity
                details. Review and update the details before proceeding with
                registration.
              </Typography>
              {isRuntimeWritesAllowed ? (
                <>
                  <Typography component="h4" variant="h6">
                    3. Choose how to register
                  </Typography>
                  <Typography variant="body2" paragraph>
                    Choose one of the following options to add your Bruno
                    collection to the Backstage Catalog.
                  </Typography>
                  <Typography component="h4" variant="subtitle1">
                    Create a pull request
                  </Typography>
                  <Typography variant="body2" paragraph>
                    Create a pull request to add a{' '}
                    <code>catalog-info.yaml</code> file alongside your
                    collection in the repository. Once the pull request is
                    merged, the Bruno collection will be automatically
                    registered in the Backstage Catalog.
                  </Typography>
                  <Typography component="h5" variant="subtitle1">
                    Add directly to the catalog
                  </Typography>
                  <Typography variant="body2" paragraph>
                    Register the Bruno collection directly in the current Bruno
                    Backstage App instance without modifying the repository.
                    This registration applies only to this instance.
                  </Typography>
                </>
              ) : (
                <>
                  <Typography component="h4" variant="h6">
                    3. Create a pull request
                  </Typography>
                  <Typography variant="body2" paragraph>
                    Create a pull request to add a{' '}
                    <code>catalog-info.yaml</code> file alongside your
                    collection in the repository. Once the pull request is
                    merged, the Bruno collection can be registered in the
                    Backstage Catalog.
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
