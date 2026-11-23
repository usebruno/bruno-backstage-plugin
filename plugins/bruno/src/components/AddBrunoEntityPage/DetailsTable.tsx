import {
  makeStyles,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableRow,
  Typography,
} from '@material-ui/core';

const useStyles = makeStyles(theme => ({
  container: {
    border: `1px solid ${theme.palette.divider}`,
    borderRadius: theme.shape.borderRadius,
  },
  row: {
    '&, &:nth-of-type(odd), &:nth-of-type(even)': {
      backgroundColor: 'transparent',
    },
    '&:last-child > *': {
      borderBottom: 'none',
    },
  },
  label: {
    width: '30%',
    whiteSpace: 'nowrap',
    fontWeight: theme.typography.fontWeightMedium as number,
    verticalAlign: 'top',
  },
  value: {
    wordBreak: 'break-word',
  },
}));

interface DetailsTableProps {
  rows: Record<string, string | string[]>;
}

const DetailsTable: React.FC<DetailsTableProps> = ({ rows }) => {
  const classes = useStyles();

  return (
    <TableContainer className={classes.container}>
      <Table size="small">
        <TableBody>
          {Object.entries(rows).map(([label, value]) => (
            <TableRow key={label} className={classes.row}>
              <TableCell component="th" scope="row" className={classes.label}>
                {label}
              </TableCell>
              <TableCell className={classes.value}>
                {Array.isArray(value)
                  ? value.map(item => (
                      <Typography key={item} variant="body2">
                        {item}
                      </Typography>
                    ))
                  : value}
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
};

export default DetailsTable;
