/**
 * Pure state for one training session. `session-store.js` adds the side
 * effects: REST saves, the attention arbiter, and the per-tab pause flag.
 */

export const STATUS = {
	IDLE: 'idle',
	RUNNING: 'running',
	PAUSED: 'paused',
	COMPLETED: 'completed',
	DISMISSED: 'dismissed',
};

/**
 * Stored progress as the server sends it.
 *
 * @param {Object} [progress] `{ status, step }` from the session payload.
 * @return {{status: 'not_started'|'in_progress'|'complete'|'dismissed', step: number}} Normal form.
 */
export function normalizeProgress(progress) {
	const raw = progress?.status;
	const step = Number.isInteger(progress?.step)
		? Math.max(0, progress.step)
		: 0;
	if (raw === 'complete' || raw === 'completed') {
		return { status: 'complete', step: 0 };
	}
	if (raw === 'dismissed') {
		return { status: 'dismissed', step: 0 };
	}
	if (raw === 'in_progress') {
		return { status: 'in_progress', step };
	}
	return { status: 'not_started', step: 0 };
}

/**
 * Whether the module runs on this page load without a user action.
 *
 * A first-visit module (`autoStart`) runs until the user finishes or skips it.
 * A sandbox module runs only when it is `active`: the page is its sandbox. On a
 * reload (`resumeOnly`), a skipped module stays skipped.
 *
 * @param {Object} session Session payload.
 * @return {boolean} True when the module asks for the page.
 */
export function wantsRun(session) {
	const { status } = normalizeProgress(session?.progress);
	if (status === 'complete') {
		return false;
	}
	if (session?.autoStart) {
		return status !== 'dismissed';
	}
	if (!session?.active) {
		return false;
	}
	return !(status === 'dismissed' && session.resumeOnly);
}

/**
 * State before the arbiter grants the page.
 *
 * @param {Object} session Session payload.
 * @return {{status: string, stepIndex: number, autoRun: boolean}} State.
 */
export function initialState(session) {
	const { status, step } = normalizeProgress(session?.progress);
	if (status === 'complete') {
		return { status: STATUS.COMPLETED, stepIndex: 0, autoRun: false };
	}
	if (status === 'dismissed' && !wantsRun(session)) {
		return { status: STATUS.DISMISSED, stepIndex: 0, autoRun: false };
	}
	return { status: STATUS.IDLE, stepIndex: step, autoRun: false };
}

function isOpen(state) {
	return state.status === STATUS.RUNNING || state.status === STATUS.PAUSED;
}

/**
 * Next state for an action. Returns the same object when nothing changes.
 *
 * @param {{status: string, stepIndex: number, autoRun: boolean}} state  State.
 * @param {{type: string, index?: number, paused?: boolean}}      action Action.
 * @return {{status: string, stepIndex: number, autoRun: boolean}} Next state.
 */
export function reduce(state, action) {
	switch (action.type) {
		case 'grant':
			if (state.status !== STATUS.IDLE) {
				return state;
			}
			return action.paused
				? { ...state, status: STATUS.PAUSED, autoRun: false }
				: { ...state, autoRun: true };
		case 'start':
			return {
				status: STATUS.RUNNING,
				stepIndex: Math.max(0, action.index ?? 0),
				autoRun: false,
			};
		case 'goTo':
			if (state.status !== STATUS.RUNNING) {
				return state;
			}
			return { ...state, stepIndex: Math.max(0, action.index) };
		case 'pause':
			if (state.status !== STATUS.RUNNING) {
				return state;
			}
			return { ...state, status: STATUS.PAUSED };
		case 'resume':
			if (state.status !== STATUS.PAUSED) {
				return state;
			}
			return { ...state, status: STATUS.RUNNING };
		case 'suspend':
			if (!isOpen(state)) {
				return state;
			}
			return {
				status: STATUS.IDLE,
				stepIndex: Math.max(0, action.index ?? state.stepIndex),
				autoRun: false,
			};
		case 'release':
			if (state.status !== STATUS.IDLE || !state.autoRun) {
				return state;
			}
			return { ...state, autoRun: false };
		case 'dismiss':
			if (!isOpen(state) && state.status !== STATUS.IDLE) {
				return state;
			}
			return { status: STATUS.DISMISSED, stepIndex: 0, autoRun: false };
		case 'complete':
			if (!isOpen(state)) {
				return state;
			}
			return { status: STATUS.COMPLETED, stepIndex: 0, autoRun: false };
		case 'restart':
			return { status: STATUS.IDLE, stepIndex: 0, autoRun: false };
		default:
			return state;
	}
}
