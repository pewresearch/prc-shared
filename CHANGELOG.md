# @prc/shared

## 1.12.1

### Patch Changes

- c574cbc: PRC Firebase no longer ships to its public mirror. The audience verification helpers moved to PRC Shared, so Datasets, Email Builder, and Quiz Builder load them from there.

## 1.12.0

### Minor Changes

- 1745322: Adds shared edge cache helpers that plugins use to let the VIP edge keep anonymous pages longer. Search pages now use them; their cache headers do not change.

### Patch Changes

- 7d551f2: A block bit that is disabled in Settings no longer renders. Before, its saved text stayed on the page (an icon bit could show as `%icon%`), and also showed in excerpts, Markdown, email, Apple News and print tables of contents. Saved post content does not change.
- 3ac538c: The full-page Status Board, Calendar, and Workspaces screens now render in standards mode for administrators and producers, as they already did for editors and authors. Before, a style printed ahead of the doctype put these screens in the browser's quirks mode.
- fc4f4ee: PRC Shared now provides the helpers that parse block content without disabled block bits and that expand synced patterns, block patterns and template parts. Quiz Builder, Apple News, Email Builder and Block Library use them.

## 1.11.0

### Minor Changes

- a96eb40: Training steps and help tips can point at stable training anchors instead of CSS selectors. `@prc/training` adds `TrainingAnchor` and `useTrainingAnchor( id )`, and a new `anchor` field on steps, help tips, `clickOnNext`, and `clickOnBack`. The anchor resolves first, in the admin page and in the editor canvas, and the selector is the fallback. A development build logs a warning when a step's target never resolves. `useTargetAnchor` is renamed to `usePopoverAnchor`.

    The Chart Builder training module and the data table help tip now use anchors that the chart wizard renders, so a class name change in the wizard does not break the training. The Save step keeps a selector because the save button is core editor markup.

    The DataViews first-visit tour and the Email Builder campaign module also move to anchors. Steps on markup that `@wordpress/dataviews` or the core editor renders (View options, Add filter, the filter bar, Publish) keep selectors.

### Patch Changes

- Updated dependencies [84e74e6]
- Updated dependencies [a96eb40]
    - @prc/charting-utilities@3.21.2
    - @prc/training@1.1.0

## 1.5.0

### Minor Changes

- 49275b5: The PRC primitives library now lives inside PRC Shared at `plugins/prc-shared/primitives/` and ships as version 2.4.0. It no longer comes from a separate repository, so a primitives change ships in the same pull request as the code that uses it.

    The library also includes the post publish pipeline lifecycle hooks from Origin `prc-primitives` trunk. They stay dormant until a site calls `PRC\Primitives\Post_Publish_Pipeline\boot()`.

- 1d96db5: PRC Scripts is now PRC Shared. The plugin slug is `prc-shared` and the npm package is `@prc/shared`. Sites that run it outside PRC Platform must activate `prc-shared` and deactivate `prc-scripts`. Plugins that declare `Requires Plugins: prc-shared` need it active.
- f8730c1: PRC Shared now loads the shared PRC primitives library for every PRC plugin when the plugins run outside PRC Platform. Plugins no longer bundle their own copy, so standalone installs need PRC Shared active.

### Patch Changes

- 867486e: The post publish pipeline now comes from `plugins/prc-shared/primitives/` instead of the `prc-post-publish-pipeline` plugin. These plugins no longer list that plugin in `Requires Plugins`. Publish, update, unpublish, and trash hooks fire the same way as before. The mu-plugin loader boots the pipeline once, so PRC Shared now runs it on the platform.
- faac5de: PRC Shared now boots the post publish pipeline itself. Sites outside the PRC Platform that run PRC Shared with plugins like PRC Schema SEO now get the publish, update, unpublish, and trash hooks.
