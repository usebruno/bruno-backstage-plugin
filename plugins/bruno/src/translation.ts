import {
  createTranslationRef,
  TranslationFunction,
} from '@backstage/frontend-plugin-api';

export const brunoTranslationRef = createTranslationRef({
  id: 'plugin.bruno',
  messages: {
    dashboardPage: {
      title: 'My Company Collection Explorer',
      createButtonTitle: 'Add Bruno Collection',
      table: {
        versionColumn: 'Version',
        title: {
          all_one: 'All Bruno Collection ({{count}})',
          all_other: 'All Bruno Collections ({{count}})',
          owned_one: 'Owned Bruno Collection ({{count}})',
          owned_other: 'Owned Bruno Collections ({{count}})',
          starred_one: 'Starred Bruno Collection ({{count}})',
          starred_other: 'Starred Bruno Collections ({{count}})',
        },
        titleWithoutCount: {
          all: 'All Bruno Collections',
          owned: 'Owned Bruno Collections',
          starred: 'Starred Bruno Collections',
        },
      },
    },
    brunoCard: {
      title: 'Bruno Collections',
      emptyState: 'No Bruno collection documents this API yet.',
      columns: {
        name: 'Name',
        version: 'Version',
        description: 'Description',
        actions: 'Actions',
      },
    },
    collectionActions: {
      openInBruno: {
        tooltip: 'Open in Bruno',
        ariaLabel: 'Open {{name}} in Bruno',
      },
      viewDocs: {
        tooltip: 'View Bruno API Docs',
        ariaLabel: 'View Bruno API Docs for {{name}}',
      },
    },
    relatedApisCard: {
      title: 'Associated APIs',
      emptyState: 'No Bruno collection documents this API yet.',
      columns: {
        name: 'Name',
        type: 'Type',
        description: 'Description',
      },
    },
    apiDocs: {
      loadError: 'Could not load the collection docs',
      frameTitle: 'Collection Docs',
      emptyState: {
        failedTitle: 'Collection docs could not be generated',
        failedDescription:
          "The collection could not be read. Check the entity's processing errors.",
        pendingTitle: 'No collection docs yet',
        pendingDescription:
          'Docs are generated the first time Backstage reads the collection from source control. Check back in a minute.',
      },
    },
    entityIconLinks: {
      openCollection: 'Open Collection',
      editEntity: 'Edit Entity',
      deleteEntity: 'Delete Entity',
    },
    editDialog: {
      title: 'Edit {{name}}',
      ownerRequired: 'An owner is required.',
      saveError: 'Could not save the collection: {{error}}',
      cancel: 'Cancel',
      save: 'Save',
      saving: 'Saving…',
      savedToast: {
        title: 'Saved {{name}}',
        description:
          'The catalog shows the changes once it has reprocessed the collection.',
      },
    },
    deleteDialog: {
      title: 'Delete {{name}}?',
      description:
        'The collection and its links to APIs are removed from this Backstage instance. The repository is not changed.',
      deleteError: 'Could not delete the collection: {{error}}',
      cancel: 'Cancel',
      delete: 'Delete',
      deleting: 'Deleting…',
      deletedToast: {
        title: 'Deleted {{name}}',
        description:
          'The catalog removes the collection once it has refreshed the Bruno collections.',
      },
    },
    collectionFields: {
      name: {
        label: 'Entity name',
        disabledHelper: 'The entity name cannot be changed.',
        helper: 'Permanent: renaming the entity later creates a new one.',
      },
      title: {
        label: 'Display title',
        placeholder: 'The name to show for this collection',
        helper: 'Shown in the catalog instead of the name.',
      },
      partOf: {
        label: 'Part of (APIs)',
        placeholder: 'Search API entities',
        helper: 'Each API becomes an entry in spec.partOf.',
        loadError: 'Could not load API entities: {{error}}',
      },
      owner: {
        label: 'Owner',
        placeholder: 'Search users and groups',
        helper: 'The user or group responsible for this collection.',
        loadError: 'Could not load owners: {{error}}',
      },
    },
    validation: {
      entityNameRequired: 'An entity name is required.',
      entityNameInvalid:
        'Use up to {{max}} letters, digits, dashes, underscores and dots, starting and ending with a letter or digit.',
      entityTitleRequired: 'A display title is required.',
      entityTitleTooLong: 'A title is at most {{max}} characters.',
      urlInvalid: 'Enter a valid URL.',
      urlUnsupportedProvider:
        'Enter a GitHub, GitLab, or Bitbucket repository URL.',
      urlIsFile: 'Enter a repository URL, not a file (/blob/) URL.',
      urlMissingGroupProject:
        'URL must include a group and project (group/project).',
      urlMissingOwnerRepo:
        'URL must include owner and repository (owner/repo).',
    },
    addCollectionPage: {
      title: 'Add Bruno Collection',
      steps: {
        enterUrl: 'Enter the collection URL',
        describe: 'Describe the collection',
        register: 'Register it',
        review: 'Review',
      },
      ingestionFlows: {
        pullRequest: 'Create Pull Request',
        addToCatalog: 'Add Entity directly to catalog',
      },
      intro: {
        title: 'Register a Bruno collection',
        learnMore: 'Learn more about Bruno collections',
        description:
          'Enter the URL of the folder that holds your Bruno collection to add it to {{appTitle}}.',
        linkTitle: 'Link to a collection folder',
        example: 'Example: {{url}}',
        linkDescription:
          'The wizard looks for a {{brunoJson}} or {{openCollection}} at the URL, and prefills the name and title from it.',
        pullRequestTitle: 'Create a pull request',
        pullRequestDescription:
          'The wizard opens a pull request that adds a {{catalogInfo}} beside the collection, and prepares the {{appTitle}} catalog to load it as soon as the pull request is merged.',
        directTitle: 'Add directly to the catalog',
        directChip: 'This instance only',
        directDescription:
          'The wizard registers the collection with this {{appTitle}} instance and leaves the repository untouched. Pick one of the two, not both.',
      },
      urlInput: {
        description:
          'Paste the URL of the folder that holds the collection. Backstage reads it and looks for a {{brunoJson}} or {{openCollection}}.',
        label: 'Collection URL',
        analyze: 'Analyze',
        next: 'Next',
        manifest: {
          collection: 'Collection',
          format: 'Format',
          manifest: 'Manifest',
          version: 'Version',
          description: 'Description',
          unnamed: '(unnamed)',
          openCollectionFormat: 'OpenCollection (YAML)',
          brunoFormat: 'Bruno (bruno.json)',
        },
      },
      probe: {
        probing: 'Looking for a Bruno collection at this URL…',
        found: 'Found {{manifestPath}}.',
        foundWithVersion: 'Found {{manifestPath}} (version {{version}}).',
        noManifest:
          'No {{brunoJson}} or {{openCollection}} found at this URL. Point at the folder that holds the collection, not at the repository root, if the collection lives in a subdirectory.',
        unreadable: 'Backstage could not read this URL: {{error}}',
      },
      metaFields: {
        ownerRequired: 'An owner is required.',
        back: 'Back',
        next: 'Next',
      },
      flowPicker: {
        ariaLabel: 'How to register the collection',
        recommended: '{{label}} (recommended)',
        pullRequestDescription:
          'Opens a pull request that adds a catalog-info.yaml to the repository. The file becomes the source of truth, and the collection appears once it merges.',
        addToCatalogDescription:
          'Registers the collection with this Backstage instance, leaving the repository untouched. It appears on the next catalog refresh.',
        back: 'Back',
        next: 'Next',
      },
      summary: {
        url: 'URL',
        entity: 'Entity',
        name: 'Name',
        title: 'Title',
        partOf: 'Part of',
        owner: 'Owner',
      },
      pullRequestFlow: {
        description:
          'This is the catalog descriptor for {{name}}. Open a pull request to add it to the root of the repository, or download it and commit it yourself.',
        defaultTitle: 'Add {{filename}} for Bruno collection {{name}}',
        defaultBody:
          'This pull request adds a **Backstage entity metadata file** for a Bruno collection, so that the collection appears in the software catalog.\n\nOpened from Backstage via the "Add Bruno Collection" flow.',
        titleLabel: 'Pull request title',
        bodyLabel: 'Pull request body',
        titleRequired: 'A pull request title is required.',
        titleTooLong: 'The title must be at most {{max}} characters.',
        unsupportedTitle: 'Pull requests are not supported for {{host}}',
        unsupportedFallbackHost: 'this repository host',
        unsupportedDescription:
          'Download the descriptor and commit it to the repository yourself, then register it as a catalog location.',
        error: 'Could not open the pull request: {{error}}',
        back: 'Back',
        download: 'Download',
        submit: 'Create pull request',
        submitting: 'Opening pull request…',
      },
      runtimeFlow: {
        description:
          'The collection is registered with this Backstage instance, and the repository stays untouched.',
        error: 'Could not create the Bruno entity: {{error}}',
        back: 'Back',
        submit: 'Create Bruno Entity',
        submitting: 'Creating Bruno entity…',
        download: 'Download',
      },
      review: {
        pullRequestOpened: 'Pull request opened: {{link}}',
        locationWatched:
          'Backstage is watching {{location}}, so the collection is ingested once the pull request merges.',
        locationFailed:
          'The catalog location could not be registered. Register {{location}} as a catalog location once the pull request merges.',
        locationFailedWithError:
          'The catalog location could not be registered ({{error}}). Register {{location}} as a catalog location once the pull request merges.',
        entityCreated: 'Bruno entity created: {{entity}}',
        entityAppearsSoon: 'It appears in the catalog shortly.',
        startOver: 'Start over',
        goToDashboard: 'Go to Bruno Dashboard',
      },
    },
  },
});

export type BrunoTranslationFunction = TranslationFunction<
  typeof brunoTranslationRef.T
>;
