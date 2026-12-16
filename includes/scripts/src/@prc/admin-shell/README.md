# @prc/admin-shell

An editor-style shell for full-page admin apps. It has a light header with a dark 60px logo tile as the back link, a centered title pill, a left panel, a right panel, and a main area. Below 960px, the panels open as drawers with a visible title and Close button.

- Script handle: `prc-admin-shell`, registered by `prc-shared`. The style handle has the same name and depends on `wp-components` and `wp-theme`.
- Global: `window.prcAdminShell`. Import from `@prc/admin-shell`, and the build maps the import to the global.
- `@wordpress/ui` 0.27.0 is bundled into this handle. Use the header controls from this package, not your own copy of `@wordpress/ui`, so its popovers share the overlay slot that `EditorShell` turns on.

## Exports

| Export                                            | What it is                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `EditorShell`                                     | The grid: `header`, `left`, `right`, `children` (the main area), `leftOpen`, `rightOpen`, `onDismiss`, `leftLabel`, `rightLabel` (the drawer title), `mainLabel`, `className`. Each region has `data-prc-admin-shell-region="header\|left\|main\|right"`.                                                                                                                                                                                                                                                                                                                   |
| `EditorShellHeader`                               | The header: `backLink: { label, href, onNavigate }`, `start`, `title`, `end`. A plain click on the logo calls `onNavigate`. A modified or middle click follows `href`.                                                                                                                                                                                                                                                                                                                                                                                                      |
| `DocumentTitle`                                   | The title pill: `title` and an optional `badge`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                            |
| `HeaderButton`, `HeaderIconButton`, `HeaderBadge` | `@wordpress/ui` `Button`, `IconButton` and `Badge`, with header defaults. Icons use the button's text color, so a pressed button shows a light icon.                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `HeaderMenu`                                      | A header menu: `label`, `icon` or `value`, `items` (`label`, `onClick`, `checked`, `disabled`, `group`), and a `footer` status line.                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `PanelHeader`, `GroupHeading`, `RowGroup`, `Row`  | Panel layout pieces. A clickable `Row` takes an `action`, a control beside its button.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `PanelTabs`                                       | `@wordpress/ui` `Tabs` (`Root`, `List`, `Tab`, `Panel`), for tabs at the top of a panel.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| `usePanelPrefs( scope, defaults, variant? )`      | Returns `{ left, right, toggle( side ), set( side, open ) }`. At 960px and above it saves the choice per user in `@wordpress/preferences` under `scope`. Below 960px, both drawers start closed, and opening or closing one is never saved, so a narrow window cannot change the desktop layout. With a `variant` (for example a view id), the left panel keeps its own open state under `panels.leftByVariant[ variant ]`. Until that variant has a saved choice, it follows the shared `panels.left` value. The right panel is always shared. Drawers ignore the variant. |
| `panelPrefsReducer`, `isPlainClick`               | The pure helpers behind `usePanelPrefs` and the back link.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |

## Example

```tsx
import {
	DocumentTitle,
	EditorShell,
	EditorShellHeader,
	HeaderIconButton,
	usePanelPrefs,
} from '@prc/admin-shell';
import { drawerLeft } from '@wordpress/icons';

function App() {
	const panels = usePanelPrefs('my-plugin/my-app', {
		left: true,
		right: false,
	});
	return (
		<EditorShell
			header={
				<EditorShellHeader
					backLink={{
						label: 'All items',
						href: listUrl,
						onNavigate: showList,
					}}
					start={
						<HeaderIconButton
							icon={drawerLeft}
							label="Left panel"
							aria-pressed={panels.left}
							onClick={() => panels.toggle('left')}
						/>
					}
					title={<DocumentTitle title="My app" />}
				/>
			}
			left={<Sidebar />}
			leftOpen={panels.left}
			rightOpen={panels.right}
			onDismiss={(side) => panels.set(side, false)}
			mainLabel="My app"
		>
			<Content />
		</EditorShell>
	);
}
```

Give the shell a mount with a height. The shell fills it with `height: 100%`.

## Credits

The shell, header, panel pieces and styles are adapted from [WordPress for Designers](https://github.com/draganescu/wordpress-for-designers/tree/b7b3df886877bc3ad6cc463d409f341ae8c93d7e) by Andrei Draganescu, commit `b7b3df8`, GPL-2.0-or-later. Each adapted file starts with the same notice.
