import { ReactNode, useRef } from 'react';
import Portal from '@material-ui/core/Portal';
import useEntityTabRow from '../../hooks/useEntityTabRow';

interface EntityTabRowActionProps {
  children: ReactNode;
  fallbackClassName?: string;
  inert?: boolean;
}

const EntityTabRowAction: React.FC<EntityTabRowActionProps> = ({
  children,
  fallbackClassName,
  inert = false,
}) => {
  const anchorRef = useRef<HTMLSpanElement | null>(null);
  const fallbackRef = useRef<HTMLDivElement | null>(null);
  const { container, fallback } = useEntityTabRow(
    anchorRef,
    fallbackRef,
    inert,
  );

  return (
    <>
      <span ref={anchorRef} hidden />
      <div
        ref={fallbackRef}
        className={fallbackClassName}
        style={fallback ? undefined : { display: 'none' }}
      />
      <Portal container={container}>{children}</Portal>
    </>
  );
};

export default EntityTabRowAction;
