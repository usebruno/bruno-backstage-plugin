import { Box, Button, makeStyles } from '@material-ui/core';
import { CollectionDetailsState } from '../../hooks/useCollectionDetails';
import { validateEntityName, validateEntityTitle } from '../../lib/entityName';
import CollectionRefFields from '../CollectionRefFields';

const useStyles = makeStyles(theme => ({
  actions: {
    display: 'flex',
    marginTop: theme.spacing(3),
    '& > * + *': {
      marginLeft: theme.spacing(1),
    },
  },
}));

interface CollectionMetaFieldsProps {
  collectionDetails: CollectionDetailsState;
  onBack: () => void;
  onNext: () => void;
}

const CollectionMetaFields: React.FC<CollectionMetaFieldsProps> = ({
  collectionDetails,
  onBack,
  onNext,
}) => {
  const { name, title, setName, setTitle, owner, setOwner, setPartOf, partOf } =
    collectionDetails;
  const classes = useStyles();
  const nameError = validateEntityName(name);
  const titleError = validateEntityTitle(title);
  const ownerError = owner ? undefined : 'An owner is required.';
  const canContinue = !nameError && !titleError && !ownerError;

  return (
    <>
      <CollectionRefFields
        name={name}
        title={title}
        setName={setName}
        setTitle={setTitle}
        partOf={partOf}
        owner={owner}
        setPartOf={setPartOf}
        setOwner={setOwner}
      />
      <Box className={classes.actions}>
        <Button onClick={onBack}>Back</Button>
        <Button
          variant="contained"
          color="primary"
          disabled={!canContinue}
          onClick={onNext}
        >
          Next
        </Button>
      </Box>
    </>
  );
};

export default CollectionMetaFields;
