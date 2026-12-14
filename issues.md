Here's every issue from this work, grouped by cause.

1. A second copy of a Backstage package inside the plugin (fixed with peer dependencies)

┌──────────────────────────────────────────────────────────────────────┬───────────────────────────────────────────────┬─────────────────────────┐
│ Error │ Package │ Where │
├──────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────┼─────────────────────────┤
│ EXTENSION_INPUT_DATA_MISSING for the Edit and Delete menu items, so │ plugin-catalog-react (the plugin's 3.3 vs the │ 1.51, 1.52 new │
│ the app failed to start │ app's 3.0/3.1) │ │
├──────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────┼─────────────────────────┤
│ App context is not available │ core-plugin-api, core-components │ old build; still on the │
│ │ │ 1.50 apps │
├──────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────┼─────────────────────────┤
│ … cannot be rendered outside a collection (table crash) │ @backstage/ui (cells from one copy, table │ version and actions │
│ │ from another) │ columns │
├──────────────────────────────────────────────────────────────────────┼───────────────────────────────────────────────┼─────────────────────────┤
│ TS2742 in module.tsx │ nested plugin-catalog-react │ build │
└──────────────────────────────────────────────────────────────────────┴───────────────────────────────────────────────┴─────────────────────────┘

2. Not having the toast API on older legacy apps (only exists from 1.52)

- No implementation available for apiRef{core.toast}. This came from the 1.51 legacy template's own NotificationsSidebarItem, not from us. I removed it from the test app.
- Deleting a collection crashed 1.51 legacy. Fixed with useSuccessToast, which falls back to alertApi.

3. Test apps and environment

- Running yarn cache clean in parallel broke installs. Fixed by cleaning once and installing one app at a time.
- GitHub rate limits stopped entities and API docs from loading. Fixed with GITHUB_TOKEN.
- An empty or misspelled token crashed the backends. Fixed by putting the right token in ~/.zshrc.
- The 1.56 test app has @backstage/ui ^0.20.0, but the release ships 0.19. That leaves two ui copies. Not fixed yet.
- The 1.50 apps still have the old build with nested copies, and they're below the supported range.

4. e2e on the version apps (harness or test issues, not the plugin)

- Ownership card didn't include Bruno: harness config.
- Catalog ingestion failed because the unprocessed-entities module was missing: harness.
- TechDocs tab and link showed on Bruno entities in the new frontend: harness filter config.
- The menu button is labelled "more" instead of "More actions" (tests 51/52): you reverted my test fix.
- Add-collection on 1.56 failed because the signals WebSocket wasn't ready yet: harness now waits for it.
- The dashboard "Starred" race (dashboard.spec.ts:44) still fails on both frontends. You reverted my fix.
- In the editor permission test, cleanup raced the page's fetch, which logged a 404. The proposed page.close() hasn't been applied.

5. Repo and publishing

- Unused yaml dependency in plugins/bruno-backend. Not removed yet.
- GITHUB_TOKEN in ~/.zshrc blocks pushes with a 403. I pushed PR #41 with it unset. The copyright commit on PR #40 is still not pushed.
- The plugins' dist folders were stale after the rename. Rebuilt, now clean.
- The docs URL docs.usebruno.com/integrations/backstage/overview returns 404.

6. Pinned-version experiment (today)

- Pinning catalog-react 3.2.2 and ui 0.17.1 fixed the table crash on 1.54 and 1.57.
- It would still fail on 1.51 and 1.52 with EXTENSION_INPUT_DATA_MISSING. That's predicted, not tested.
- It leaves duplicate copies on 1.57.
