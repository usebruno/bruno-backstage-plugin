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
import CollectionUrlInput from './CollectionUrlInput';
import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';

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
                          {collectionManifest?.name
                            ? `${collectionManifest.name} · ${collectionUrl}`
                            : collectionUrl}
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
                      nextStep={() => setActiveStep(1)}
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
