import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import YAML from 'yaml';

const DEMO_DIR = path.resolve(import.meta.dirname, '..');
const APIS_DIR = path.join(DEMO_DIR, 'catalog-model', 'apis');
const COLLECTIONS_DIR = path.join(DEMO_DIR, 'collections');
const BRUNO_ENTITIES_FILE = path.join(
  DEMO_DIR,
  'bruno-entities',
  'bruno-collections.yaml',
);
const COLLECTION_URL_BASE =
  'https://github.com/usebruno/bruno-backstage-plugin/tree/updating-demo-data/examples/demo/collections';
const BRU_VERSION = '1.16.0';
const BACKSTAGE_COMMIT = 'c06dbf852650baa5fe940c375b44245a4f3fe252';
const HTTP_METHODS = [
  'get',
  'put',
  'post',
  'delete',
  'options',
  'head',
  'patch',
  'trace',
];

const SOURCES = {
  spotifyWebApi: {
    file: path.join(import.meta.dirname, 'sources', 'spotify-web-api.yaml'),
    sha256: '2d888d731358ae8a97126ffd4117d257305943f06721734abe9af24962bf38c3',
  },
  spotifyAds: {
    file: path.join(import.meta.dirname, 'sources', 'spotify-ads-api-v3.yaml'),
    sha256: '304dcdc36afd0665085f3d9ba6c5f0879a55b4ed484b5060f913435c475a2f93',
  },
  catalog: {
    plugin: 'catalog',
    sha256: 'd5fcc9753842135bd789d60a3eeeac1bea307b5acb2691faedffad01d6c9f246',
  },
  scaffolder: {
    plugin: 'scaffolder',
    sha256: 'bd16868ebd23257af43b0685b14cf46853781793e26fc1006ae3e9b64f2745be',
  },
  search: {
    plugin: 'search',
    sha256: 'b53b7597776d5102713e172c0c0c7db680b41cdd6dd8d1153e21fa70045236af',
  },
  notifications: {
    plugin: 'notifications',
    sha256: 'a6a1f260951b9e2e62df646dec05c8020eb7b2a12553719fe6da5a14c5432e3c',
  },
  events: {
    plugin: 'events',
    sha256: 'b59516297bfa27394d6c2ae82a6e17741a15cb505feff55c39358c966e106f2e',
  },
};

const WEB_API_GROUPS = [
  { name: 'spotify-player', tags: ['Player'], count: 15 },
  { name: 'spotify-playlists', tags: ['Playlists'], count: 21 },
  { name: 'spotify-library-users', tags: ['Library', 'Users'], count: 30 },
  {
    name: 'spotify-podcasts-audiobooks',
    tags: ['Shows', 'Episodes', 'Audiobooks', 'Chapters'],
    count: 10,
  },
  { name: 'spotify-search-browse', tags: ['Search', 'Categories'], count: 3 },
  {
    name: 'spotify-catalog',
    tags: ['Albums', 'Artists', 'Tracks', 'Genres', 'Markets'],
    count: 17,
  },
];

const APIS = [
  {
    name: 'spotify-catalog',
    title: 'Spotify Catalog API',
    description:
      'Albums, artists, tracks, genres and markets from the Spotify Web API.',
    tag: 'spotify',
    system: 'artist-engagement-portal',
    owner: 'artists-team',
  },
  {
    name: 'spotify-search-browse',
    title: 'Spotify Search & Browse API',
    description: 'Search and browse categories from the Spotify Web API.',
    tag: 'spotify',
    system: 'artist-engagement-portal',
    owner: 'artists-team',
  },
  {
    name: 'spotify-player',
    title: 'Spotify Player API',
    description: 'Playback state and player control from the Spotify Web API.',
    tag: 'spotify',
    system: 'audio-playback',
    owner: 'playback-team',
  },
  {
    name: 'spotify-playlists',
    title: 'Spotify Playlists API',
    description: 'Playlist management from the Spotify Web API.',
    tag: 'spotify',
    system: 'audio-playback',
    owner: 'playback-team',
  },
  {
    name: 'spotify-library-users',
    title: 'Spotify Library & Users API',
    description:
      'Saved items, follows and user profiles from the Spotify Web API.',
    tag: 'spotify',
    system: 'artist-engagement-portal',
    owner: 'artists-team',
  },
  {
    name: 'spotify-podcasts-audiobooks',
    title: 'Spotify Podcasts & Audiobooks API',
    description:
      'Shows, episodes, audiobooks and chapters from the Spotify Web API.',
    tag: 'spotify',
    system: 'podcast',
    owner: 'podcast-team',
  },
  {
    name: 'spotify-ads',
    title: 'Spotify Ads API',
    description: 'The Spotify Ads API v3 for managing ad campaigns.',
    tag: 'spotify',
    system: 'ads-platform',
    owner: 'ads-team',
  },
  {
    name: 'backstage-catalog',
    title: 'Backstage Catalog API',
    description: 'The Backstage software catalog backend API.',
    tag: 'backstage',
    system: 'backstage',
    owner: 'platform-team',
  },
  {
    name: 'backstage-scaffolder',
    title: 'Backstage Scaffolder API',
    description: 'The Backstage scaffolder backend API.',
    tag: 'backstage',
    system: 'backstage',
    owner: 'platform-team',
  },
  {
    name: 'backstage-search',
    title: 'Backstage Search API',
    description: 'The Backstage search backend API.',
    tag: 'backstage',
    system: 'backstage',
    owner: 'platform-team',
  },
  {
    name: 'backstage-notifications-events',
    title: 'Backstage Notifications & Events API',
    description: 'The Backstage notifications and events backend APIs.',
    tag: 'backstage',
    system: 'backstage',
    owner: 'platform-team',
  },
];

const COLLECTIONS = [
  {
    folder: 'spotify-web-api',
    title: 'Spotify Web API',
    owner: 'engineering',
    partOf: [
      'spotify-catalog',
      'spotify-search-browse',
      'spotify-player',
      'spotify-playlists',
      'spotify-library-users',
      'spotify-podcasts-audiobooks',
    ],
  },
  {
    folder: 'spotify-music-discovery',
    title: 'Spotify Music Discovery',
    owner: 'artists-team',
    partOf: ['spotify-catalog', 'spotify-search-browse'],
  },
  {
    folder: 'spotify-playback',
    title: 'Spotify Playback',
    owner: 'playback-team',
    partOf: ['spotify-player'],
  },
  {
    folder: 'spotify-playlists-library',
    title: 'Spotify Playlists & Library',
    owner: 'playback-team',
    partOf: ['spotify-playlists', 'spotify-library-users'],
  },
  {
    folder: 'spotify-podcasts',
    title: 'Spotify Podcasts',
    owner: 'podcast-team',
    partOf: ['spotify-podcasts-audiobooks', 'spotify-library-users'],
  },
  {
    folder: 'spotify-ads-campaigns',
    title: 'Spotify Ads Campaigns',
    owner: 'ads-team',
    partOf: ['spotify-ads'],
  },
  {
    folder: 'backstage',
    entityName: 'backstage-collection',
    title: 'Backstage Platform',
    owner: 'platform-team',
    partOf: [
      'backstage-catalog',
      'backstage-scaffolder',
      'backstage-search',
      'internal_backstage_openapi_doc',
    ],
    input: 'internal_backstage_openapi_doc',
  },
  {
    folder: 'backstage-catalog',
    title: 'Backstage Catalog',
    owner: 'platform-team',
    partOf: ['backstage-catalog', 'internal_backstage_openapi_doc'],
    input: 'backstage-catalog',
  },
  {
    folder: 'backstage-scaffolder',
    title: 'Backstage Scaffolder',
    owner: 'platform-team',
    partOf: ['backstage-scaffolder'],
  },
  {
    folder: 'backstage-notifications-events',
    title: 'Backstage Notifications & Events',
    owner: 'platform-team',
    partOf: ['backstage-notifications-events'],
  },
];

function sha256(text) {
  return createHash('sha256').update(text).digest('hex');
}

async function loadSource({ file, plugin, sha256: expected }) {
  const text = file
    ? fs.readFileSync(file, 'utf8')
    : await fetchText(
        `https://raw.githubusercontent.com/backstage/backstage/${BACKSTAGE_COMMIT}/plugins/${plugin}-backend/src/schema/openapi.yaml`,
      );
  const actual = sha256(text);
  if (actual !== expected) {
    throw new Error(
      `${file ?? plugin}: sha256 ${actual} does not match ${expected}`,
    );
  }
  return YAML.parse(text);
}

async function fetchText(url) {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`${url}: HTTP ${res.status}`);
  }
  return res.text();
}

function operations(spec) {
  const ops = [];
  for (const [route, item] of Object.entries(spec.paths ?? {})) {
    for (const method of HTTP_METHODS) {
      if (item[method]) {
        ops.push({ route, method, op: item[method] });
      }
    }
  }
  return ops;
}

function decodePointer(segment) {
  return segment.replace(/~1/g, '/').replace(/~0/g, '~');
}

function collectRefs(node, found) {
  if (Array.isArray(node)) {
    node.forEach(child => collectRefs(child, found));
  } else if (node && typeof node === 'object') {
    for (const [key, value] of Object.entries(node)) {
      if (
        key === '$ref' &&
        typeof value === 'string' &&
        value.startsWith('#/components/')
      ) {
        const [, , section, name] = value.split('/').map(decodePointer);
        found.push([section, name]);
      } else {
        collectRefs(value, found);
      }
    }
  }
}

function prune(spec) {
  const { components, ...rest } = spec;
  if (!components) {
    return spec;
  }
  const used = new Map();
  const queue = [];
  collectRefs(rest, queue);
  while (queue.length) {
    const [section, name] = queue.shift();
    const names = used.get(section) ?? new Set();
    if (names.has(name)) {
      continue;
    }
    names.add(name);
    used.set(section, names);
    collectRefs(components[section]?.[name], queue);
  }
  const pruned = {};
  for (const [section, entries] of Object.entries(components)) {
    const kept =
      section === 'securitySchemes'
        ? entries
        : Object.fromEntries(
            Object.entries(entries).filter(([name]) =>
              used.get(section)?.has(name),
            ),
          );
    if (Object.keys(kept).length) {
      pruned[section] = kept;
    }
  }
  return { ...rest, components: pruned };
}

function filterTags(spec) {
  const usedTags = new Set(operations(spec).flatMap(({ op }) => op.tags ?? []));
  if (!spec.tags) {
    return spec;
  }
  return { ...spec, tags: spec.tags.filter(tag => usedTags.has(tag.name)) };
}

function withMeta(spec, title, serverUrl) {
  return {
    ...spec,
    info: { ...spec.info, title },
    servers: [{ url: serverUrl }],
  };
}

function apiTitle(name) {
  return APIS.find(api => api.name === name).title;
}

function splitWebApi(source) {
  const buckets = new Map(WEB_API_GROUPS.map(group => [group.name, {}]));
  for (const { route, method, op } of operations(source)) {
    const group = WEB_API_GROUPS.find(g =>
      (op.tags ?? []).some(tag => g.tags.includes(tag)),
    );
    if (!group) {
      throw new Error(`${method.toUpperCase()} ${route} matches no API`);
    }
    const tag = op.tags.find(t => group.tags.includes(t));
    const paths = buckets.get(group.name);
    paths[route] = { ...paths[route], [method]: { ...op, tags: [tag] } };
  }
  const specs = {};
  for (const group of WEB_API_GROUPS) {
    const spec = prune(
      filterTags(
        withMeta(
          { ...source, paths: buckets.get(group.name) },
          apiTitle(group.name),
          'https://api.spotify.com/v1',
        ),
      ),
    );
    const count = operations(spec).length;
    if (count !== group.count) {
      throw new Error(
        `${group.name}: expected ${group.count} operations, got ${count}`,
      );
    }
    specs[group.name] = spec;
  }
  return specs;
}

function prefixPlugin(spec, prefix, tag) {
  const paths = {};
  for (const [route, item] of Object.entries(spec.paths)) {
    const full = route === '/' ? prefix : `${prefix}${route}`;
    paths[full] = Object.fromEntries(
      Object.entries(item).map(([key, value]) =>
        HTTP_METHODS.includes(key) && !value.tags
          ? [key, { ...value, tags: [tag] }]
          : [key, value],
      ),
    );
  }
  return { ...spec, paths, tags: [...(spec.tags ?? []), { name: tag }] };
}

function merge(specs, title) {
  const [first, ...others] = specs;
  for (const spec of others) {
    if (
      spec.openapi !== first.openapi ||
      !isDeepStrictEqual(spec.servers, first.servers)
    ) {
      throw new Error(`${title}: specs differ in openapi version or servers`);
    }
  }
  const merged = {
    ...first,
    info: { ...first.info, title },
    paths: {},
    tags: [],
    components: {},
  };
  for (const spec of specs) {
    for (const [route, item] of Object.entries(spec.paths)) {
      for (const method of Object.keys(item)) {
        if (merged.paths[route]?.[method]) {
          throw new Error(`${title}: duplicate ${method} ${route}`);
        }
      }
      merged.paths[route] = { ...merged.paths[route], ...item };
    }
    for (const tag of spec.tags ?? []) {
      if (!merged.tags.some(t => t.name === tag.name)) {
        merged.tags.push(tag);
      }
    }
    for (const [section, entries] of Object.entries(spec.components ?? {})) {
      merged.components[section] ??= {};
      for (const [name, value] of Object.entries(entries)) {
        const existing = merged.components[section][name];
        if (existing !== undefined && !isDeepStrictEqual(existing, value)) {
          throw new Error(`${title}: conflicting components.${section}.${name}`);
        }
        merged.components[section][name] = value;
      }
    }
  }
  if (!merged.tags.length) {
    delete merged.tags;
  }
  return prune(merged);
}

function apiEntityYaml(api, spec) {
  const entity = {
    apiVersion: 'backstage.io/v1alpha1',
    kind: 'API',
    metadata: {
      name: api.name,
      title: api.title,
      description: api.description,
      tags: [api.tag, 'rest'],
    },
    spec: {
      type: 'openapi',
      lifecycle: 'production',
      owner: api.owner,
      system: api.system,
    },
  };
  const definition = YAML.stringify(spec, { lineWidth: 0 });
  const indented = definition
    .replace(/\n$/, '')
    .split('\n')
    .map(line => (line ? `    ${line}` : ''))
    .join('\n');
  const text = `${YAML.stringify(entity)}  definition: |\n${indented}\n`;
  if (!isDeepStrictEqual(YAML.parse(YAML.parse(text).spec.definition), spec)) {
    throw new Error(`${api.name}: definition does not round-trip`);
  }
  return text;
}

function readApiDefinition(name) {
  const file = fs
    .readdirSync(APIS_DIR)
    .map(f => path.join(APIS_DIR, f))
    .find(f => YAML.parse(fs.readFileSync(f, 'utf8')).metadata.name === name);
  return YAML.parse(YAML.parse(fs.readFileSync(file, 'utf8')).spec.definition);
}

function importCollection(collection, spec, tmpRoot) {
  const work = path.join(tmpRoot, collection.folder);
  const out = path.join(work, 'out');
  fs.mkdirSync(out, { recursive: true });
  const source = path.join(work, 'openapi.yaml');
  fs.writeFileSync(
    source,
    YAML.stringify(
      { ...spec, info: { ...spec.info, title: collection.title } },
      { lineWidth: 0 },
    ),
  );
  execFileSync(
    'bru',
    [
      'import',
      'openapi',
      '--source',
      source,
      '--output',
      out,
      '--collection-name',
      collection.title,
    ],
    { stdio: 'pipe' },
  );
  const created = fs.readdirSync(out);
  if (created.length !== 1) {
    throw new Error(`${collection.folder}: bru created ${created.length} dirs`);
  }
  const target = path.join(COLLECTIONS_DIR, collection.folder);
  fs.rmSync(target, { recursive: true, force: true });
  fs.cpSync(path.join(out, created[0]), target, { recursive: true });
}

function brunoEntitiesYaml() {
  return COLLECTIONS.map(collection =>
    YAML.stringify({
      apiVersion: 'usebruno.com/v1alpha1',
      kind: 'Bruno',
      metadata: {
        name: collection.entityName ?? `${collection.folder}-collection`,
        title: collection.title,
      },
      spec: {
        type: 'collection',
        owner: collection.owner,
        url: `${COLLECTION_URL_BASE}/${collection.folder}`,
        partOf: collection.partOf.map(name => `api:default/${name}`),
      },
    }),
  ).join('---\n');
}

async function main() {
  const bruVersion = execFileSync('bru', ['--version'], {
    encoding: 'utf8',
  }).trim();
  if (bruVersion !== BRU_VERSION) {
    throw new Error(`bru ${BRU_VERSION} is required, found ${bruVersion}`);
  }

  const sources = {};
  for (const [key, source] of Object.entries(SOURCES)) {
    sources[key] = await loadSource(source);
  }

  const specs = {
    ...splitWebApi(sources.spotifyWebApi),
    'spotify-ads': withMeta(
      sources.spotifyAds,
      apiTitle('spotify-ads'),
      'https://api-partner.spotify.com/ads/v3',
    ),
  };
  for (const plugin of ['catalog', 'scaffolder', 'search']) {
    specs[`backstage-${plugin}`] = withMeta(
      sources[plugin],
      apiTitle(`backstage-${plugin}`),
      `https://demo.backstage.io/api/${plugin}`,
    );
  }
  specs['backstage-notifications-events'] = merge(
    [
      prefixPlugin(sources.notifications, '/notifications', 'Notifications'),
      prefixPlugin(sources.events, '/events', 'Events'),
    ].map(spec =>
      withMeta(spec, apiTitle('backstage-notifications-events'), 'https://demo.backstage.io/api'),
    ),
    apiTitle('backstage-notifications-events'),
  );

  for (const api of APIS) {
    fs.writeFileSync(
      path.join(APIS_DIR, `${api.name}-api.yaml`),
      apiEntityYaml(api, specs[api.name]),
    );
  }

  const tmpRoot = fs.mkdtempSync(path.join(os.tmpdir(), 'bruno-demo-'));
  try {
    for (const collection of COLLECTIONS) {
      const spec = collection.input
        ? specs[collection.input] ?? readApiDefinition(collection.input)
        : merge(
            collection.partOf.map(name => specs[name]),
            collection.title,
          );
      importCollection(collection, spec, tmpRoot);
    }
  } finally {
    fs.rmSync(tmpRoot, { recursive: true, force: true });
  }

  fs.writeFileSync(BRUNO_ENTITIES_FILE, brunoEntitiesYaml());
}

await main();
