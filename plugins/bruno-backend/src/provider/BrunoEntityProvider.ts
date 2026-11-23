import {
  EntityProvider,
  EntityProviderConnection,
} from '@backstage/plugin-catalog-node';
import { Config } from '@backstage/config';
import {
  LoggerService,
  SchedulerServiceTaskRunner,
} from '@backstage/backend-plugin-api';
import { makeValidator } from '@backstage/catalog-model';
import { EventsService } from '@backstage/plugin-events-node';
import { BrunoManifestProbe } from '../manifest/types';
import { BrunoEntity } from '../types';
import { readBrunoCollections } from '../service/brunoConfig';
import { errorMessage } from '../utils/errors';
import { BRUNO_COLLECTIONS_TOPIC } from '../constants';
import {
  buildEntity,
  describeOrigin,
  disambiguationAdvice,
  LOCATION_TYPE,
} from './utils';
import {
  SourceEntry,
  SourceOrigin,
  StoredCollection,
  StoredCollectionReader,
} from './types';

const validators = makeValidator();

export interface BrunoCollectionEntityProviderOptions {
  config: Config;
  logger: LoggerService;
  probe: Pick<BrunoManifestProbe, 'normalize'>;
  taskRunner: SchedulerServiceTaskRunner;
  events: EventsService;
  storedCollections: StoredCollectionReader;
}

export class BrunoCollectionEntityProvider implements EntityProvider {
  private connection?: EntityProviderConnection;
  private lastStored?: StoredCollection[];
  private pending?: Promise<void>;
  private rerun = false;

  constructor(private readonly options: BrunoCollectionEntityProviderOptions) {}

  getProviderName(): string {
    return 'BrunoCollectionEntityProvider';
  }

  async connect(connection: EntityProviderConnection): Promise<void> {
    this.connection = connection;
    await this.options.events.subscribe({
      id: this.getProviderName(),
      topics: [BRUNO_COLLECTIONS_TOPIC],
      onEvent: () => this.refresh(),
    });
    await this.options.taskRunner.run({
      id: this.getProviderName(),
      fn: () => this.refresh(),
    });
  }

  refresh(): Promise<void> {
    if (this.pending) {
      this.rerun = true;
      return this.pending;
    }
    this.pending = this.drain().finally(() => {
      this.pending = undefined;
    });
    return this.pending;
  }

  private async drain(): Promise<void> {
    do {
      this.rerun = false;
      try {
        await this.run();
      } catch (error) {
        this.options.logger.error(
          'BrunoCollectionEntityProvider refresh failed',
          error instanceof Error ? error : new Error(String(error)),
        );
      }
    } while (this.rerun);
  }

  async run(): Promise<void> {
    if (!this.connection) {
      throw new Error('BrunoCollectionEntityProvider is not connected');
    }
    const { config, logger, probe } = this.options;

    let stored: StoredCollection[];
    try {
      stored = await this.options.storedCollections.list();
      this.lastStored = stored;
    } catch (error) {
      if (this.lastStored === undefined) {
        logger.warn(
          'BrunoCollectionEntityProvider could not read the UI-created ' +
            'collections and has none cached from an earlier run in this ' +
            'process; SKIPPING this refresh entirely. Emitting now would apply ' +
            'a `full` mutation whose entity set is missing every UI-created ' +
            'collection, and a full mutation deletes by set difference — the ' +
            'catalog would drop them all.',
          error instanceof Error ? error : new Error(String(error)),
        );
        return;
      }
      logger.warn(
        'BrunoCollectionEntityProvider could not read the UI-created ' +
          'collections; emitting the last set this process read successfully.',
        error instanceof Error ? error : new Error(String(error)),
      );
      stored = this.lastStored;
    }

    const entities: BrunoEntity[] = [];
    const claimed = new Map<string, { url: string; origin: SourceOrigin }>();
    let skipped = 0;
    let fromConfig = 0;
    let fromUi = 0;

    const sources: SourceEntry[] = [
      ...readBrunoCollections(config, logger).map(entry => ({
        url: entry.url,
        name: entry.name,
        title: entry.title,
        partOf: entry.partOf,
        owner: entry.owner,
        origin: 'config' as const,
      })),
      ...stored.map(row => ({
        url: row.url,
        name: row.name,
        title: row.title,
        partOf: row.partOf,
        owner: row.owner,
        origin: 'ui' as const,
      })),
    ];

    for (const entry of sources) {
      let url: string;
      try {
        url = probe.normalize(entry.url);
      } catch (e) {
        logger.error(
          `Bruno collection "${entry.url}": not a usable URL: ${errorMessage(
            e,
          )}; skipping.`,
        );
        skipped += 1;
        continue;
      }

      const name = entry.name;
      if (!validators.isValidEntityName(name)) {
        logger.error(
          `Bruno collection ${url} (${describeOrigin(entry.origin)}): ` +
            `"${name}" is not a valid entity name; it must be 1-63 ` +
            'characters of [a-zA-Z0-9], separated by [-_.]; skipping.',
        );
        skipped += 1;
        continue;
      }

      const claimKey = name.toLocaleLowerCase('en-US');
      const claimedBy = claimed.get(claimKey);
      if (claimedBy !== undefined) {
        logger.error(
          `Bruno collection ${url} (${describeOrigin(entry.origin)}): entity ` +
            `name "${name}" is already used by ${claimedBy.url} ` +
            `(${describeOrigin(claimedBy.origin)}); skipping. ` +
            `${disambiguationAdvice(entry.origin, claimedBy.origin)}`,
        );
        skipped += 1;
        continue;
      }
      claimed.set(claimKey, { url, origin: entry.origin });
      if (entry.origin === 'config') {
        fromConfig += 1;
      } else {
        fromUi += 1;
      }
      entities.push(
        buildEntity({
          name,
          title: entry.title,
          url,
          partOf: entry.partOf,
          owner: entry.owner,
          origin: entry.origin,
        }),
      );
    }

    await this.connection.applyMutation({
      type: 'full',
      entities: entities.map(entity => ({
        entity,
        locationKey: `${LOCATION_TYPE}:${this.getProviderName()}`,
      })),
    });

    logger.info(
      `BrunoCollectionEntityProvider emitted ${entities.length} Bruno ` +
        `entity(ies) (${fromConfig} from config, ${fromUi} from the UI), ` +
        `skipped ${skipped}.`,
    );
  }
}
