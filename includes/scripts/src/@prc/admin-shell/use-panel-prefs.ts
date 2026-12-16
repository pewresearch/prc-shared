/**
 * Adapted from WordPress for Designers, src/shell/view-prefs.js
 * (https://github.com/draganescu/wordpress-for-designers, commit b7b3df8).
 * Copyright Andrei Draganescu. GPL-2.0-or-later.
 */
import { useViewportMatch } from '@wordpress/compose';
import { useRegistry, useSelect } from '@wordpress/data';
import { useReducer } from '@wordpress/element';
import { store as preferencesStore } from '@wordpress/preferences';

export type PanelSide = 'left' | 'right';

export type PanelPrefs = Readonly<Record<PanelSide, boolean>>;

/**
 * What is saved. `left` is the shared value. `leftByVariant` holds the left
 * panel's open state for each variant, such as a view id.
 */
export type StoredPanelPrefs = PanelPrefs & {
	readonly leftByVariant?: Readonly<Record<string, boolean>>;
};

export type PanelPrefsAction =
	| { type: 'toggle'; side: PanelSide; variant?: string }
	| { type: 'set'; side: PanelSide; open: boolean; variant?: string };

const PREFERENCE = 'panels';

const DRAWERS_CLOSED: PanelPrefs = { left: false, right: false };

function isOpen(
	state: StoredPanelPrefs,
	side: PanelSide,
	variant?: string
): boolean {
	if (side === 'left' && variant !== undefined) {
		return state.leftByVariant?.[variant] ?? state.left;
	}
	return state[side];
}

export function panelPrefsReducer(
	state: StoredPanelPrefs,
	action: PanelPrefsAction
): StoredPanelPrefs {
	const { side, variant } = action;
	const open =
		action.type === 'toggle' ? !isOpen(state, side, variant) : action.open;
	if (isOpen(state, side, variant) === open) {
		return state;
	}
	if (side === 'left' && variant !== undefined) {
		return {
			...state,
			leftByVariant: { ...state.leftByVariant, [variant]: open },
		};
	}
	return { ...state, [side]: open };
}

/**
 * The panels become drawers below this width. At 960px two panels would leave
 * the main area less than half the screen.
 */
export const DRAWER_BELOW = 'large';

export function useDrawerLayout(): boolean {
	return useViewportMatch(DRAWER_BELOW, '<');
}

/**
 * Whether each panel is open. At 960px and above the choice is saved per user in
 * `@wordpress/preferences` under `scope`. Below 960px the panels are
 * drawers that start closed, and opening one is not saved.
 *
 * With a `variant`, such as a view id, the left panel keeps its own open
 * state for that variant. Until the variant has a saved choice, it follows the
 * shared left value. The right panel is always shared. Drawers ignore the
 * variant.
 *
 * @param scope    Preferences scope, e.g. `prc-publish-workflows/workspaces-shell`.
 * @param defaults Open state before the user has chosen.
 * @param variant  Optional key for the left panel's own open state.
 */
export function usePanelPrefs(
	scope: string,
	defaults: PanelPrefs,
	variant?: string
) {
	const isDrawer = useDrawerLayout();
	const registry = useRegistry();
	const [drawers, dispatchDrawers] = useReducer(
		panelPrefsReducer,
		DRAWERS_CLOSED
	);
	const saved: Partial<StoredPanelPrefs> | undefined = useSelect(
		(select) => select(preferencesStore).get(scope, PREFERENCE),
		[scope]
	);
	const stored: StoredPanelPrefs = { ...defaults, ...saved };
	const prefs = isDrawer
		? drawers
		: {
				left: isOpen(stored, 'left', variant),
				right: stored.right,
			};

	const dispatch = (action: PanelPrefsAction) => {
		if (isDrawer) {
			dispatchDrawers({ ...action, variant: undefined });
			return;
		}
		const current: StoredPanelPrefs = {
			...defaults,
			...registry.select(preferencesStore).get(scope, PREFERENCE),
		};
		registry
			.dispatch(preferencesStore)
			.set(
				scope,
				PREFERENCE,
				panelPrefsReducer(current, { ...action, variant })
			);
	};

	return {
		left: prefs.left,
		right: prefs.right,
		toggle: (side: PanelSide) => dispatch({ type: 'toggle', side }),
		set: (side: PanelSide, open: boolean) =>
			dispatch({ type: 'set', side, open }),
	};
}
