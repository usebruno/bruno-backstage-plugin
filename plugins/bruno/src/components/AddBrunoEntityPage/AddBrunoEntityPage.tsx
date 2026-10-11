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
import { useSearchParams } from 'react-router-dom';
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
import { INGESTION_FLOW, IngestionFlowText } from '../../constants';

const PART_OF_PARAM = 'partOf';

const STEPS = [
  'Enter the collection URL',
  'Describe the collection',
  'Register it',
  'Review',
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
  const [searchParams] = useSearchParams();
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
                      initialPartOf={
                        searchParams.get(PART_OF_PARAM) ?? undefined
                      }
                      onBack={() => setActiveStep(0)}
                      onNext={() => setActiveStep(2)}
                    />
                  </StepContent>
                </Step>

                {canUserDecideIngestionFlow && (
                  <Step>
                    <StepLabel
                      optional={
                        activeStep > 1 && (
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
                  <StepLabel>{IngestionFlowText[ingestionFlow]}</StepLabel>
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
          <Grid item xs={12} md={6} />
        </Grid>
      </Content>
    </>
  );
};

export default AddBrunoEntityPage;
