/**
 * WordPress Dependencies
 */
import { useEffect, useMemo, useSyncExternalStore } from '@wordpress/element';

/**
 * Internal Dependencies
 */
import { getSessionStore } from './session-store';

const noSubscription = () => () => {};
const noState = () => null;

/**
 * One training module's session on this page.
 *
 * `status` is `idle`, `running`, `paused`, `completed`, or `dismissed`.
 * `stepIndex` is the index in the module's full step list. `autoRun` is true
 * when the module owns the page and stored progress says to run now; call
 * `start( index )` to run, or `release()` to give the page back.
 *
 * Every change is saved through the REST URLs in the session payload.
 *
 * @param {string} moduleId Module id, as registered in PHP.
 * @return {Object|null} `{ module, status, stepIndex, autoRun, start, next, back, goTo,
 *                       pause, resume, suspend, release, dismiss, complete, restart }`,
 *                       or null when PHP attached no session for the module.
 */
export function useTrainingSession(moduleId) {
	const store = getSessionStore(moduleId);
	const state = useSyncExternalStore(
		store ? store.subscribe : noSubscription,
		store ? store.getState : noState
	);

	useEffect(() => store?.claim(), [store]);

	return useMemo(
		() =>
			store && state
				? { module: store.module, ...state, ...store.actions }
				: null,
		[store, state]
	);
}
