import {
  Box,
  Button,
  FormControlLabel,
  makeStyles,
  Radio,
  RadioGroup,
  Typography,
} from '@material-ui/core';
import { INGESTION_FLOW, IngestionFlowText } from '../../constants';

const useStyles = makeStyles(theme => ({
  description: {
    marginLeft: theme.spacing(4),
    marginBottom: theme.spacing(1),
  },
  actions: {
    display: 'flex',
    marginTop: theme.spacing(3),
    '& > * + *': {
      marginLeft: theme.spacing(1),
    },
  },
}));

const FLOW_DESCRIPTIONS: Record<INGESTION_FLOW, string> = {
  PULL_REQUEST_CREATION:
    'Opens a pull request that adds a catalog-info.yaml to the repository. ' +
    'The file becomes the source of truth, and the collection appears once ' +
    'it merges.',
  ADD_DIRECTLY_TO_CATALOG:
    'Registers the collection with this Backstage instance, leaving the ' +
    'repository untouched. It appears on the next catalog refresh.',
};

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

  return (
    <>
      <RadioGroup
        aria-label="How to register the collection"
        name="ingestion-flow"
        value={ingestionFlow}
        onChange={event =>
          setIngestionFlow(event.target.value as INGESTION_FLOW)
        }
      >
        {FLOWS.map(flow => (
          <Box key={flow}>
            <FormControlLabel
              value={flow}
              control={<Radio />}
              label={`${IngestionFlowText[flow]} ${
                flow === 'PULL_REQUEST_CREATION' ? '(recommended)' : ''
              }`}
            />
            <Typography
              variant="body2"
              color="textSecondary"
              className={classes.description}
            >
              {FLOW_DESCRIPTIONS[flow]}
            </Typography>
          </Box>
        ))}
      </RadioGroup>
      <Box className={classes.actions}>
        <Button onClick={onBack}>Back</Button>
        <Button variant="contained" color="primary" onClick={onNext}>
          Next
        </Button>
      </Box>
    </>
  );
};

export default IngestionFlowPicker;
