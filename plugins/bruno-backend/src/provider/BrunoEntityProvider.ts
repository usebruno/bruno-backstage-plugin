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
import { BrunoManifestProbe } from '../manifest/types';
import { StoredCollection, StoredCollectionReader } from './storedCollection';
import { BrunoEntity } from '../types';
import { readBrunoCollections } from '../service/brunoConfig';
import { errorMessage } from '../processor/utils';
import {
  buildEntity,
  describeOrigin,
  disambiguationAdvice,
  LOCATION_TYPE,
} from './utils';
import { SourceEntry, SourceOrigin } from './types';

const validators = makeValidator();

export interface BrunoCollectionEntityProviderOptions {
  config: Config;
  logger: LoggerService;
  probe: Pick<BrunoManifestProbe, 'normalize'>;
  taskRunnner: SchedulerServiceTaskRunner;
  storedCollections: StoredCollectionReader;
}

export class BrunoCollectionEntityProvider implements EntityProvider {
  private connection?: EntityProviderConnection;
  private lastStored?: StoredCollection[];

  constructor(private readonly options: BrunoCollectionEntityProviderOptions) {}

  getProviderName(): string {
    return 'BrunoCollectionEntityProvider';
  }

  async connect(connection: EntityProviderConnection): Promise<void> {
    this.connection = connection;
    await this.options.taskRunnner.run({
      id: this.getProviderName(),
      fn: async () => {
        await this.run();
      },
    });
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
