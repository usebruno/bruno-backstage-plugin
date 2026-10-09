import { Content, Header, InfoCard } from '@backstage/core-components';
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
import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';
import CollectionUrlInput from './CollectionUrlInput';
import CollectionMetaFields from './CollectionMetaFields';
import useCollectionDetails from '../../hooks/useCollectionDetails';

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

  const [activeStep, setActiveStep] = useState(0);
  const [searchParams] = useSearchParams();
  const details = useCollectionDetails(collectionManifest, collectionUrl);
  return (
    <>
      <Header title="Add Bruno Collection" />
      <Content>
        <Grid container spacing={3}>
          <Grid item xs={12} md={6}>
            <InfoCard>
              <Stepper activeStep={activeStep} orientation="vertical">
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
                          {`${details.title} (${details.name})`}
                        </Typography>
                      )
                    }
                  >
                    {STEPS[1]}
                  </StepLabel>
                  <StepContent>
                    <CollectionMetaFields
                      collectionDetails={details}
                      initialPartOf={
                        searchParams.get(PART_OF_PARAM) ?? undefined
                      }
                      onBack={() => setActiveStep(0)}
                      onNext={() => setActiveStep(2)}
                    />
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
