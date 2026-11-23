import {
  Box,
  Button,
  FormControlLabel,
  makeStyles,
  Radio,
  RadioGroup,
  Typography,
} from '@material-ui/core';
import { useTranslationRef } from '@backstage/frontend-plugin-api';
import { INGESTION_FLOW, INGESTION_FLOW_KEYS } from '../../constants';
import { brunoTranslationRef } from '../../translation';
import { useStepActionsStyles } from './useStepActionsStyles';
import { useCatalogFilename } from '../../hooks/useCatalogInfo';

const useStyles = makeStyles(theme => ({
  description: {
    marginLeft: theme.spacing(4),
    marginBottom: theme.spacing(1),
  },
}));

const FLOWS: INGESTION_FLOW[] = [
  'PULL_REQUEST_CREATION',
  'ADD_DIRECTLY_TO_CATALOG',
];

interface IngestionFlowPickerProps {
  ingestionFlow: INGESTION_FLOW;
  setIngestionFlow: (flow: INGESTION_FLOW) => void;
  onBack: () => void;
  onNext: () => void;
}

const IngestionFlowPicker: React.FC<IngestionFlowPickerProps> = ({
  ingestionFlow,
  setIngestionFlow,
  onBack,
  onNext,
}) => {
  const classes = useStyles();
  const actionClasses = useStepActionsStyles();
  const { t } = useTranslationRef(brunoTranslationRef);
  const filename = useCatalogFilename();

  return (
    <>
      <RadioGroup
        data-testid="bruno-add-flow-picker"
        aria-label={t('addCollectionPage.flowPicker.ariaLabel')}
        name="ingestion-flow"
        value={ingestionFlow}
        onChange={event =>
          setIngestionFlow(event.target.value as INGESTION_FLOW)
        }
      >
        {FLOWS.map(flow => {
          const key = INGESTION_FLOW_KEYS[flow];
          const label = t(`addCollectionPage.ingestionFlows.${key}`);
          return (
            <Box key={flow}>
              <FormControlLabel
                data-testid={
                  flow === 'PULL_REQUEST_CREATION'
                    ? 'bruno-add-flow-pull-request'
                    : 'bruno-add-flow-add-to-catalog'
                }
                value={flow}
                control={<Radio />}
                label={
                  flow === 'PULL_REQUEST_CREATION'
                    ? t('addCollectionPage.flowPicker.recommended', { label })
                    : label
                }
              />
              <Typography
                variant="body2"
                color="textSecondary"
                className={classes.description}
                data-testid={
                  flow === 'PULL_REQUEST_CREATION'
                    ? 'bruno-add-flow-pull-request-description'
                    : 'bruno-add-flow-add-to-catalog-description'
                }
              >
                {flow === 'PULL_REQUEST_CREATION'
                  ? t('addCollectionPage.flowPicker.pullRequestDescription', {
                      catalogInfo: <code>{filename}</code>,
                    })
                  : t('addCollectionPage.flowPicker.addToCatalogDescription')}
              </Typography>
            </Box>
          );
        })}
      </RadioGroup>
      <Box className={actionClasses.actions}>
        <Button data-testid="bruno-add-flow-back" onClick={onBack}>
          {t('addCollectionPage.flowPicker.back')}
        </Button>
        <Button
          data-testid="bruno-add-flow-next"
          variant="contained"
          color="primary"
          onClick={onNext}
        >
          {t('addCollectionPage.flowPicker.next')}
        </Button>
      </Box>
    </>
  );
};

export default IngestionFlowPicker;
