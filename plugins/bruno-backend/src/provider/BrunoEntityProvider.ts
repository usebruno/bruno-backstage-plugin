import {
  EntityProvider,
  EntityProviderConnection,
} from '@backstage/plugin-catalog-node';
import { Config } from '@backstage/config';
import {
  LoggerService,
  SchedulerServiceTaskRunner,
} from '@backstage/backend-plugin-api';
import { BrunoManifestProbe } from '../manifest/manifestProbe';
import { StoredCollection, StoredCollectionReader } from './storedCollection';
import { BrunoEntity } from '../types';
import { readBrunoCollections } from '../service/brunoConfig';
import {
  buildEntity,
  describeOrigin,
  disambiguationAdvice,
  LOCATION_TYPE,
} from './utils';

export class BrunoCollectionEntityProvider implements EntityProvider {
  private config: Config;
  private logger: LoggerService;
  private probe: BrunoManifestProbe;
  private taskRunnner: SchedulerServiceTaskRunner;
  private storedCollections: StoredCollectionReader;

  private connection?: EntityProviderConnection;
  private lastStored?: StoredCollection[];

  constructor(
    config: Config,
    logger: LoggerService,
    probe: BrunoManifestProbe,
    taskRunnner: SchedulerServiceTaskRunner,
    storedCollections: StoredCollectionReader,
  ) {
    this.config = config;
    this.logger = logger;
    this.probe = probe;
    this.taskRunnner = taskRunnner;
    this.storedCollections = storedCollections;
  }

  getProviderName(): string {
    return 'BrunoCollectionProvider';
  }

  async connect(connection: EntityProviderConnection): Promise<void> {
    this.connection = connection;
    this.taskRunnner.run({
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

    let stored: StoredCollection[];
    try {
      stored = await this.storedCollections.list();
      this.lastStored = stored;
    } catch (error) {
      if (this.lastStored === undefined) {
        this.logger.warn(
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
      this.logger.warn(
        'BrunoCollectionEntityProvider could not read the UI-created ' +
          'collections; emitting the last set this process read successfully.',
        error instanceof Error ? error : new Error(String(error)),
      );
      stored = this.lastStored;
    }

    const entities: BrunoEntity[] = [];
    const claimed = new Map<string, { url: string; origin: SourceOrigin }>();
    const claimedUrls = new Map<string, string>();
    let skipped = 0;
    let fromConfig = 0;
    let fromUi = 0;
    let fromDiscovery = 0;

    const sources: SourceEntry[] = [
      ...readBrunoCollections(this.config, this.logger).map(entry => ({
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
        url = this.probe.normalize(entry.url);
      } catch (e) {
        this.logger.error(
          `Bruno collection "${entry.url}": not a usable URL: ${String(
            (e as Error)?.message ?? e,
          )}; skipping.`,
        );
        skipped += 1;
        continue;
      }

      const name = entry.name;
      const claimKey = name.toLocaleLowerCase('en-US');
      const claimedBy = claimed.get(claimKey);
      if (claimedBy !== undefined) {
        this.logger.error(
          `Bruno collection ${url} (${describeOrigin(entry.origin)}): entity ` +
            `name "${name}" is already used by ${claimedBy.url} ` +
            `(${describeOrigin(claimedBy.origin)}); skipping. ` +
            `${disambiguationAdvice(entry.origin, claimedBy.origin)}`,
        );
        skipped += 1;
        continue;
      }
      claimed.set(claimKey, { url, origin: entry.origin });
      claimedUrls.set(url, name);
      if (entry.origin === 'config') {
        fromConfig += 1;
      } else if (entry.origin === 'ui') {
        fromUi += 1;
      } else {
        fromDiscovery += 1;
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

    this.logger.info(
      `BrunoCollectionEntityProvider emitted ${entities.length} Bruno ` +
        `entity(ies) (${fromConfig} from config, ${fromUi} from the UI, ` +
        `${fromDiscovery} discovered), skipped ${skipped}.`,
    );
  }
}
