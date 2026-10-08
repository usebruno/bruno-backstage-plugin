import { describeRefs } from './describeRefs';

describe('describeRefs', () => {
  it('quotes and joins refs', () => {
    expect(describeRefs([])).toBe('');
    expect(describeRefs(['a'])).toBe('`a`');
    expect(describeRefs(['a', 'b'])).toBe('`a` and `b`');
    expect(describeRefs(['a', 'b', 'c'])).toBe('`a`, `b` and `c`');
  });
});
