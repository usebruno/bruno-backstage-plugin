import { RefObject, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { makeStyles } from '@material-ui/core/styles';

type TabRowKind = 'wrap' | 'scroll';

interface TabRow {
  row: HTMLElement;
  kind: TabRowKind;
  host: HTMLElement;
}

const ROW_ATTRIBUTE = 'data-bruno-tab-row';
const HOST_ATTRIBUTE = 'data-bruno-tab-actions';
const CONTAINER_ATTRIBUTE = 'data-bruno-tab-action-content';

export const MIN_SCROLL_TABS_WIDTH = 160;
export const PLACEMENT_HYSTERESIS = 24;

const useGlobalStyles = makeStyles(theme => ({
  '@global': {
    [`[${ROW_ATTRIBUTE}]`]: {
      display: 'flex',
      alignItems: 'center',
    },
    [`[${ROW_ATTRIBUTE}] > :not([${HOST_ATTRIBUTE}])`]: {
      flex: 'none',
    },
    [`[${ROW_ATTRIBUTE}="scroll"] > :not([${HOST_ATTRIBUTE}])`]: {
      flex: '1 1 auto',
      minWidth: 0,
    },
    [`[${HOST_ATTRIBUTE}]`]: {
      display: 'flex',
      alignItems: 'center',
      flex: 'none',
      marginInlineStart: 'auto',
      paddingInlineStart: `${theme.spacing(1)}px`,
    },
    [`[${ROW_ATTRIBUTE}="scroll"] > [${HOST_ATTRIBUTE}]`]: {
      paddingInlineEnd: `${theme.spacing(3)}px`,
    },
    [`[${HOST_ATTRIBUTE}][hidden]`]: {
      display: 'none',
    },
    [`[${CONTAINER_ATTRIBUTE}]`]: {
      display: 'inline-flex',
      alignItems: 'center',
    },
  },
}));

const findTabRow = (anchor: HTMLElement) => {
  const main = anchor.closest('main');
  if (!main) {
    return null;
  }
  const precedesAnchor = (element: Element | null | undefined) =>
    !!element &&
    !element.contains(anchor) &&
    Boolean(
      element.compareDocumentPosition(anchor) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    );
  const wrapper = Array.from(
    main.querySelectorAll<HTMLElement>('.bui-HeaderTabsWrapper'),
  ).find(precedesAnchor);
  if (wrapper) {
    return { row: wrapper, kind: 'wrap' as const };
  }
  const tabs = Array.from(main.querySelectorAll('[role="tablist"]'))
    .map(tablist => tablist.closest('[class*="MuiTabs-root"]')?.parentElement)
    .find(precedesAnchor);
  return tabs ? { row: tabs, kind: 'scroll' as const } : null;
};

const horizontalPadding = (element: HTMLElement) => {
  const style = window.getComputedStyle(element);
  return (
    (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0)
  );
};

const tabsWidth = ({ row, host }: TabRow) =>
  Array.from(row.children).reduce(
    (width, child) => (child === host ? width : width + child.scrollWidth),
    0,
  );

const dispatchResize = () => window.dispatchEvent(new Event('resize'));

export default function useEntityTabRow(
  anchorRef: RefObject<HTMLElement | null>,
  fallbackRef: RefObject<HTMLElement | null>,
  inert: boolean,
) {
  useGlobalStyles();
  const [container] = useState(() => {
    const element = document.createElement('div');
    element.setAttribute(CONTAINER_ATTRIBUTE, '');
    return element;
  });
  const [tabRow, setTabRow] = useState<TabRow | null>();
  const [placed, setPlaced] = useState(true);
  const placedRef = useRef(placed);
  placedRef.current = placed;

  useLayoutEffect(() => {
    let current: TabRow | null = null;
    const detach = () => {
      if (!current) {
        return;
      }
      const { row, host } = current;
      host.remove();
      if (!row.querySelector(`[${HOST_ATTRIBUTE}]`)) {
        row.removeAttribute(ROW_ATTRIBUTE);
      }
      current = null;
    };
    const attach = () => {
      const anchor = anchorRef.current;
      const found = anchor ? findTabRow(anchor) : null;
      if (found) {
        const host = document.createElement('div');
        host.setAttribute(HOST_ATTRIBUTE, '');
        found.row.appendChild(host);
        found.row.setAttribute(ROW_ATTRIBUTE, found.kind);
        current = { ...found, host };
      }
      setTabRow(current);
    };
    attach();

    const main = anchorRef.current?.closest('main');
    let frame = 0;
    const observer =
      main && typeof MutationObserver !== 'undefined'
        ? new MutationObserver(() => {
            if (frame) {
              return;
            }
            frame = requestAnimationFrame(() => {
              frame = 0;
              if (!current?.host.isConnected) {
                detach();
                attach();
              }
            });
          })
        : undefined;
    if (main) {
      observer?.observe(main, { childList: true, subtree: true });
    }
    return () => {
      observer?.disconnect();
      cancelAnimationFrame(frame);
      detach();
      requestAnimationFrame(dispatchResize);
    };
  }, [anchorRef]);

  useLayoutEffect(() => {
    if (tabRow === undefined) {
      return;
    }
    if (tabRow) {
      tabRow.host.hidden = !placed;
    }
    const parent = tabRow && placed ? tabRow.host : fallbackRef.current;
    if (!parent || container.parentElement === parent) {
      return;
    }
    const focused = container.contains(document.activeElement)
      ? (document.activeElement as HTMLElement)
      : null;
    parent.appendChild(container);
    focused?.focus();
  }, [tabRow, placed, container, fallbackRef]);

  useLayoutEffect(() => {
    if (!tabRow) {
      return undefined;
    }
    const evaluate = () => {
      const action =
        container.getBoundingClientRect().width +
        horizontalPadding(tabRow.host);
      const tabs =
        tabRow.kind === 'wrap' ? tabsWidth(tabRow) : MIN_SCROLL_TABS_WIDTH;
      const slack = placedRef.current ? 0 : PLACEMENT_HYSTERESIS;
      const available = tabRow.row.clientWidth - horizontalPadding(tabRow.row);
      setPlaced(tabs + action + slack <= available);
    };
    evaluate();
    const observer =
      typeof ResizeObserver === 'undefined'
        ? undefined
        : new ResizeObserver(evaluate);
    observer?.observe(tabRow.row);
    observer?.observe(container);
    Array.from(tabRow.row.children).forEach(child => {
      if (child !== tabRow.host) {
        observer?.observe(child);
      }
    });
    return () => observer?.disconnect();
  }, [tabRow, container]);

  useLayoutEffect(() => {
    if (!tabRow || !inert) {
      return undefined;
    }
    const { host } = tabRow;
    host.setAttribute('inert', '');
    return () => host.removeAttribute('inert');
  }, [tabRow, inert]);

  useEffect(() => {
    if (!tabRow) {
      return undefined;
    }
    const frame = requestAnimationFrame(dispatchResize);
    return () => cancelAnimationFrame(frame);
  }, [tabRow, placed]);

  useEffect(() => () => container.remove(), [container]);

  return {
    container,
    fallback: tabRow === null || (!!tabRow && !placed),
  };
}
