import { ConfigReader } from '@backstage/config';
import { readRefreshSeconds, readSchedule } from './schedule';

describe('readRefreshSeconds', () => {
  it('defaults to 60 seconds', () => {
    expect(readRefreshSeconds(new ConfigReader({}))).toBe(60);
    expect(
      readRefreshSeconds(new ConfigReader({ bruno: { schedule: {} } })),
    ).toBe(60);
  });

  it('reads bruno.schedule.frequencySeconds', () => {
    expect(
      readRefreshSeconds(
        new ConfigReader({ bruno: { schedule: { frequencySeconds: 15 } } }),
      ),
    ).toBe(15);
  });
});

describe('readSchedule', () => {
  it('uses the defaults when unset', () => {
    expect(readSchedule(new ConfigReader({}))).toEqual({
      frequency: { seconds: 60 },
      timeout: { seconds: 30 },
      initialDelay: { seconds: 3 },
    });
  });

  it('reads the configured frequency and timeout', () => {
    expect(
      readSchedule(
        new ConfigReader({
          bruno: { schedule: { frequencySeconds: 120, timeoutSeconds: 45 } },
        }),
      ),
    ).toEqual({
      frequency: { seconds: 120 },
      timeout: { seconds: 45 },
      initialDelay: { seconds: 3 },
    });
  });

  it('defaults the timeout when only the frequency is set', () => {
    expect(
      readSchedule(
        new ConfigReader({ bruno: { schedule: { frequencySeconds: 10 } } }),
      ).timeout,
    ).toEqual({ seconds: 30 });
  });
});
