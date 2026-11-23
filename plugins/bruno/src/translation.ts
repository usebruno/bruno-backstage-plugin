import {
  createTranslationRef,
  TranslationFunction,
} from '@backstage/frontend-plugin-api';

export const brunoTranslationRef = createTranslationRef({
  id: 'plugin.bruno',
  messages: {
    dashboardPage: {
      title: '{{orgName}} Collection Explorer',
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
    collectionInfoCard: {
      title: 'Bruno',
      actions: {
        openInBruno: 'Open in Bruno',
      },
      docs: {
        title: 'Overview',
        empty: 'This collection has no docs.',
      },
    },
    collectionActions: {
      openInBruno: {
        tooltip: 'Open in Bruno',
        ariaLabel: 'Open {{name}} in Bruno',
      },
      viewCollection: {
        tooltip: 'View Bruno Collection',
        ariaLabel: 'View Bruno Collection {{name}}',
      },
    },
    relatedApisCard: {
      title: 'Associated APIs',
      emptyState: 'This collection is not part of any API yet.',
      columns: {
        name: 'Name',
        type: 'Type',
        description: 'Description',
      },
    },
    collection: {
      loadError: 'Could not load the collection',
      frameTitle: 'Bruno collection',
      fullScreen: {
        open: 'View full screen',
        close: 'Close full screen',
        breadcrumbs: 'Collection location',
      },
      emptyState: {
        failedTitle: 'Collection could not be generated',
        failedDescription:
          "The collection could not be read. Check the entity's processing errors.",
        pendingTitle: 'Collection not available yet',
        pendingDescription:
          'The collection is loaded the first time Backstage reads it from source control. Check back in a minute.',
      },
    },
    apiCollections: {
      loadError: 'Could not load the Bruno collections for this API',
      tabsLabel: 'Bruno collections',
      emptyState: {
        title: 'No Bruno collections yet',
        description: 'Link a Bruno collection to this API to see it here.',
      },
    },
    contextMenu: {
      editEntity: 'Edit Entity',
      deleteEntity: 'Delete entity',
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
        describe: 'Describe the Bruno Entity',
        register: 'Choose how to register',
        review: 'Finish',
      },
      ingestionFlows: {
        pullRequest: 'Create Pull Request',
        addToCatalog: 'Add Entity directly to catalog',
      },
      ingestionFlowSteps: {
        pullRequest: 'Review Pull Request',
        addToCatalog: 'Review Details',
      },
      intro: {
        title: 'Add a Bruno collection to the Catalog',
        learnMore: 'Learn more about Bruno Entities',
        description:
          'Register your collection as a {{entity}} to give it its own entry in the Backstage Catalog. Your team can discover the collection, explore its API documentation, and open it in Bruno Desktop.',
        entity: 'Bruno entity',
        connectApisTitle: 'Connect collections to APIs',
        connectApisDescription:
          'Link your Bruno entity to an existing API entity so developers can discover the collection alongside its API. You can also register standalone collections, such as those for partner or third-party APIs.',
        apiDocsTitle: 'View API documentation',
        apiDocsDescription:
          'View your collection as API documentation directly on its Bruno entity page in Backstage. Browse available requests and examples without leaving Backstage.',
        openInBrunoTitle: 'Open in Bruno Desktop',
        openInBrunoDescription:
          'Open the collection in Bruno Desktop in one click from Bruno entity page to run requests and continue working with it.',
        ownershipTitle: 'Manage ownership and relationships',
        ownershipDescription:
          'Assign an owner to your collection and link it to related APIs, services, and other resources in the Backstage Catalog.',
      },
      urlInput: {
        description:
          'Paste the URL of the folder that holds the collection. Backstage reads it and looks for a {{brunoJson}} or {{openCollection}}.',
        label: 'Collection URL',
        placeholder: 'https://github.com/owner/repo/tree/main/collection',
        analyze: 'Analyze',
        next: 'Next',
        manifest: {
          name: 'Name',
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
          'Opens a pull request to add a {{catalogInfo}} file to the collection repository. Once merged, the file becomes the source of truth, and the collection is added to the Backstage Catalog.',
        addToCatalogDescription:
          'Registers the collection in the current Backstage instance without modifying the repository. The collection appears in the catalog after the next refresh.',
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
          'Open a pull request to add the {{catalogInfo}} to the root of the repository, or download it and commit it yourself.',
        defaultTitle: 'Register "{{name}}" bruno collection in Backstage',
        defaultBody:
          "This pull request adds a `{{filename}}` file to register the Bruno collection in the Backstage Catalog.\n\nOnce merged, the collection will be available in the catalog.\n\nCreated via Backstage's **Add Bruno Collection** flow.",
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
