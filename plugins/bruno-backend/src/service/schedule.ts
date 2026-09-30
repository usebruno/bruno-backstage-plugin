import type { SchedulerServiceTaskScheduleDefinition } from '@backstage/backend-plugin-api';
import type { Config } from '@backstage/config';

const DEFAULT_FREQUENCY_SECONDS = 60;
const DEFAULT_TIMEOUT_SECONDS = 30;

export function readRefreshSeconds(config: Config): number {
  return (
    config
      .getOptionalConfig('bruno.schedule')
      ?.getOptionalNumber('frequencySeconds') ?? DEFAULT_FREQUENCY_SECONDS
  );
}

export function readSchedule(
  config: Config,
): SchedulerServiceTaskScheduleDefinition {
  const scheduleConfig = config.getOptionalConfig('bruno.schedule');
  const frequencySeconds = readRefreshSeconds(config);
  const timeoutSeconds =
    scheduleConfig?.getOptionalNumber('timeoutSeconds') ??
    DEFAULT_TIMEOUT_SECONDS;

  return {
    frequency: { seconds: frequencySeconds },
    timeout: { seconds: timeoutSeconds },
    initialDelay: { seconds: 3 },
  };
}
