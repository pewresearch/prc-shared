# PRC Shared (`@prc/shared`)

Registers the shared `@prc/*` and third-party scripts, styles and script modules, and holds the `prc/primitives` PHP library. Most other PRC plugins need it for their scripts, admin pages or PHP helpers.

## Code map

- Bootstrap: `prc-shared.php` calls the primitives `boot()` functions, then loads `includes/class-bootstrap.php`. `client-mu-plugins/plugin-loader.php` loads the plugin after `prc-icon-library`.
- PHP: `includes/scripts/class-scripts.php` (script handles), `includes/script-modules/class-script-modules.php`, `includes/scripts/class-settings-page-boot.php` (React admin pages), `includes/utils.php` (icon rendering), `includes/trait-cli-audience-verification.php` (WP-CLI audience flags), `primitives/src/`.
- JavaScript: `includes/scripts/src/@prc/` (one package per folder, such as `admin-shell`, `components` and `training`), `includes/scripts/src/third-party/`, `includes/script-modules/modules/`.
- REST, WP-CLI: `prc-api/v3/components/wp-entity-search` and `prc-api/v3/utils/postid-by-url` (both need `edit_posts`); `wp prc claims`.
- Depends on / used by: icons come from `plugins/prc-icon-library/`. Most `prc-*` plugins list `prc-shared` in `Requires Plugins`.

## Rules: do not break

- `prc-datasets`, `prc-email-builder` and `prc-quiz-builder` load `includes/trait-cli-audience-verification.php` by its path. Keep it in this plugin: they ship to public mirrors, and `prc-firebase` does not.
- Only this plugin may require `prc/primitives` in its `composer.json`. The `PRIMITIVES_OWNER_PLUGIN` check in `bin/prc-lint.mjs` (`npm run lint:repo`) fails for any other plugin.
- On platform, the root `composer.json` maps each primitives namespace and functions file by hand. Add a new module there and in `primitives/composer.json`, or it loads in only one of the two setups.
- A new `@prc/*` package needs an entry in `requestToExternal` and `requestToHandle` in `dependency-extraction.js`. Without it, each consumer bundles its own copy.
- `includes/scripts/class-scripts.php` loads REST classes from `includes/scripts/src/@prc/components/`, not from the build. Those source files must ship.
- `primitives/src/post-publish-pipeline/Pipeline.php` fires `publish` only from `draft` or `future`, and `unpublish` only from `publish` to `draft`. A `pending` post that goes live fires `update`. Many plugins listen to these hook names.
- Do not change the row name or value format in `primitives/src/concurrency/Lease.php`. A row from an earlier release must still block during a deploy.
- Do not add Firebase imports to `includes/scripts/src/@prc/components/exports.ts`. They would add the `firebase` handle to `prc-components`, and so to each script that uses it. `tests/prc-shared/unit/components-barrel-no-firebase.test.ts` checks this.

## Test

- PHP: `npm run test:php -- prc-shared`
- Primitives: `npm run test:php -- prc-primitives`; lease and run-once model: `npm run verify:formal -- concurrency`
- JS unit: `npm run test -w @prc/shared`
- JS unit (Node): `node --test <file>` for the files that import `node:test`, such as `tests/prc-shared/unit/audience-build-panel-status.test.js`
- Admin shell: `node --test tests/prc-admin-shell/unit/*.test.mjs`
- E2E (dev-env must run): `npx playwright test tests/prc-shared/e2e`
- Add a changeset (`npx changeset`) when you change source files.

## Docs

- Developer docs: `docs/plugins/prc-shared/`
- Post publish pipeline: `docs/plugins/prc-post-publish-pipeline/`
- Primitives: `primitives/README.md`
