import { act, render } from '@testing-library/react';
import EntityTabRowAction from '../components/CollectionView/EntityTabRowAction';
import { MIN_SCROLL_TABS_WIDTH, PLACEMENT_HYSTERESIS } from './useEntityTabRow';

class MockResizeObserver {
  static instances: MockResizeObserver[] = [];
  observed: Element[] = [];
  disconnected = false;
  constructor(readonly callback: () => void) {
    MockResizeObserver.instances.push(this);
  }
  observe(element: Element) {
    this.observed.push(element);
  }
  disconnect() {
    this.disconnected = true;
  }
}

const element = (tag: string, className?: string) => {
  const node = document.createElement(tag);
  if (className) {
    node.className = className;
  }
  return node;
};

const setWidth = (
  node: HTMLElement,
  property: 'clientWidth' | 'scrollWidth',
  value: number,
) => Object.defineProperty(node, property, { configurable: true, value });

const buiPage = () => {
  const main = element('main');
  const header = element('div', 'bui-HeaderBottom');
  const row = element('div', 'bui-HeaderTabsWrapper');
  const tabs = element('nav');
  row.appendChild(tabs);
  header.appendChild(row);
  const content = element('div');
  main.append(header, content);
  document.body.appendChild(main);
  return { main, header, row, tabs, content };
};

const legacyPage = () => {
  const main = element('main');
  const row = element('div');
  const tabs = element('div', 'MuiTabs-root');
  const scroller = element('div', 'MuiTabs-scroller');
  const tablist = element('div');
  tablist.setAttribute('role', 'tablist');
  scroller.appendChild(tablist);
  tabs.appendChild(scroller);
  row.appendChild(tabs);
  const content = element('article');
  main.append(row, content);
  document.body.appendChild(main);
  setWidth(row, 'clientWidth', 1000);
  return { main, row, tabs, content };
};

const muiTabs = () => {
  const tabs = element('div', 'MuiTabs-root');
  const tablist = element('div');
  tablist.setAttribute('role', 'tablist');
  tabs.appendChild(tablist);
  const wrapper = element('div');
  wrapper.appendChild(tabs);
  return wrapper;
};

const renderAction = (content: HTMLElement, inert = false) =>
  render(
    <EntityTabRowAction fallbackClassName="toolbar" inert={inert}>
      <button>Action</button>
    </EntityTabRowAction>,
    { container: content },
  );

const action = () => document.querySelector('button')!;
const hostOf = (row: HTMLElement) =>
  row.querySelector<HTMLElement>(':scope > [data-bruno-tab-actions]');

const ACTION_WIDTH = 40;

const mockLayout = () => {
  jest
    .spyOn(HTMLElement.prototype, 'getBoundingClientRect')
    .mockImplementation(function measure(this: HTMLElement) {
      return {
        width: this.hasAttribute('data-bruno-tab-action-content')
          ? ACTION_WIDTH
          : 0,
      } as DOMRect;
    });
  jest.spyOn(window, 'getComputedStyle').mockReturnValue({
    paddingLeft: '0px',
    paddingRight: '0px',
  } as CSSStyleDeclaration);
};

const resizeRow = (row: HTMLElement, width: number) => {
  setWidth(row, 'clientWidth', width);
  act(() => {
    MockResizeObserver.instances
      .filter(observer => !observer.disconnected)
      .forEach(observer => observer.callback());
  });
};

describe('useEntityTabRow', () => {
  const originalResizeObserver = window.ResizeObserver;

  beforeEach(() => {
    document.body.innerHTML = '';
    MockResizeObserver.instances = [];
    window.ResizeObserver = MockResizeObserver as any;
    jest
      .spyOn(window, 'requestAnimationFrame')
      .mockImplementation((callback: FrameRequestCallback) => {
        act(() => callback(0));
        return 0;
      });
    jest.spyOn(window, 'cancelAnimationFrame').mockImplementation(() => {});
  });

  afterEach(() => {
    window.ResizeObserver = originalResizeObserver;
    jest.restoreAllMocks();
  });

  it('places the action in the new frontend tab row', () => {
    const { row, content } = buiPage();

    renderAction(content);

    expect(hostOf(row)).toContainElement(action());
    expect(row).toHaveAttribute('data-bruno-tab-row', 'wrap');
    expect(content.querySelector('.toolbar')).toHaveStyle({ display: 'none' });
  });

  it('places the action beside the legacy scrollable tabs', () => {
    const { row, tabs, content } = legacyPage();

    renderAction(content);

    expect(hostOf(row)).toContainElement(action());
    expect(tabs.nextElementSibling).toBe(hostOf(row));
    expect(row).toHaveAttribute('data-bruno-tab-row', 'scroll');
  });

  it('prefers the new frontend tab row over other tab lists', () => {
    const { row, content } = buiPage();
    const inner = muiTabs();
    content.appendChild(inner);
    const slot = element('div');
    content.appendChild(slot);

    renderAction(slot);

    expect(hostOf(row)).toContainElement(action());
    expect(hostOf(inner)).toBeNull();
  });

  it('ignores tab lists that come after or around the action', () => {
    const main = element('main');
    const around = muiTabs();
    const slot = element('div');
    around.firstElementChild!.appendChild(slot);
    const after = muiTabs();
    main.append(around, after);
    document.body.appendChild(main);

    renderAction(slot);

    expect(document.querySelector('[data-bruno-tab-actions]')).toBeNull();
    expect(slot.querySelector('.toolbar')).toContainElement(action());
    expect(slot.querySelector('.toolbar')).not.toHaveStyle({
      display: 'none',
    });
  });

  it('falls back to the toolbar outside a main element', () => {
    const content = element('div');
    document.body.appendChild(content);

    renderAction(content);

    expect(content.querySelector('.toolbar')).toContainElement(action());
  });

  it('removes the host and the row marker on unmount', () => {
    const { row, content } = buiPage();
    const second = element('div');
    content.after(second);

    const first = renderAction(content);
    const other = renderAction(second);
    expect(row.querySelectorAll('[data-bruno-tab-actions]')).toHaveLength(2);

    first.unmount();
    expect(row.querySelectorAll('[data-bruno-tab-actions]')).toHaveLength(1);
    expect(row).toHaveAttribute('data-bruno-tab-row', 'wrap');

    other.unmount();
    expect(hostOf(row)).toBeNull();
    expect(row).not.toHaveAttribute('data-bruno-tab-row');
  });

  it('moves to the new tab row when the header renders again', async () => {
    const { header, row, content } = buiPage();
    renderAction(content);

    const next = element('div', 'bui-HeaderTabsWrapper');
    next.appendChild(element('nav'));
    await act(async () => {
      header.replaceChild(next, row);
    });

    expect(hostOf(next)).toContainElement(action());
    expect(next).toHaveAttribute('data-bruno-tab-row', 'wrap');
  });

  it('asks the page to lay out again once placed and on unmount', () => {
    const { content } = buiPage();
    const onResize = jest.fn();
    window.addEventListener('resize', onResize);

    const { unmount } = renderAction(content);
    expect(onResize).toHaveBeenCalled();

    onResize.mockClear();
    unmount();
    expect(onResize).toHaveBeenCalled();
    window.removeEventListener('resize', onResize);
  });

  it('makes the tab row action inert while asked to', () => {
    const { row, content } = buiPage();

    const { rerender } = renderAction(content, true);
    expect(hostOf(row)).toHaveAttribute('inert');

    rerender(
      <EntityTabRowAction fallbackClassName="toolbar">
        <button>Action</button>
      </EntityTabRowAction>,
    );
    expect(hostOf(row)).not.toHaveAttribute('inert');
  });

  it('falls back when the tabs and the action do not fit in the row', () => {
    mockLayout();
    const { row, tabs, content } = buiPage();
    setWidth(tabs, 'scrollWidth', 280);
    setWidth(row, 'clientWidth', 300);

    renderAction(content);

    expect(content.querySelector('.toolbar')).toContainElement(action());
    expect(hostOf(row)).toHaveAttribute('hidden');
  });

  it('returns to the row only past the hysteresis and leaves only when it overflows', () => {
    mockLayout();
    const { row, tabs, content } = buiPage();
    const needed = 280 + ACTION_WIDTH;
    setWidth(tabs, 'scrollWidth', 280);
    setWidth(row, 'clientWidth', needed - 1);
    renderAction(content);
    expect(hostOf(row)).not.toContainElement(action());

    resizeRow(row, needed);
    expect(hostOf(row)).not.toContainElement(action());

    resizeRow(row, needed + PLACEMENT_HYSTERESIS);
    expect(hostOf(row)).toContainElement(action());
    expect(hostOf(row)).not.toHaveAttribute('hidden');

    resizeRow(row, needed);
    expect(hostOf(row)).toContainElement(action());

    resizeRow(row, needed - 1);
    expect(content.querySelector('.toolbar')).toContainElement(action());
  });

  it('keeps legacy tabs in the row while a minimal tabs width still fits', () => {
    mockLayout();
    const { row, tabs, content } = legacyPage();
    setWidth(tabs, 'scrollWidth', 2000);
    setWidth(row, 'clientWidth', 600);

    renderAction(content);
    expect(hostOf(row)).toContainElement(action());

    resizeRow(row, MIN_SCROLL_TABS_WIDTH + ACTION_WIDTH - 1);
    expect(content.querySelector('.toolbar')).toContainElement(action());
  });

  it('keeps focus on the action when it moves', () => {
    mockLayout();
    const { row, tabs, content } = buiPage();
    setWidth(tabs, 'scrollWidth', 280);
    setWidth(row, 'clientWidth', 300);
    renderAction(content);
    action().focus();

    resizeRow(row, 1000);

    expect(hostOf(row)).toContainElement(action());
    expect(action()).toHaveFocus();
  });
});
