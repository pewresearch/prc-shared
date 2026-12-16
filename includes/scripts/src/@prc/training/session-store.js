/**
 * WordPress Dependencies
 */
import apiFetch from '@wordpress/api-fetch';
import { doAction } from '@wordpress/hooks';

/**
 * Internal Dependencies
 */
import { ATTENTION_PRIORITY, requestAttention } from './attention';
import { STATUS, initialState, reduce, wantsRun } from './session-state';

/**
 * `@wordpress/hooks` action that fires after the server marks a module complete.
 * Arguments: `( moduleId, response )`. `response` is the body of the complete
 * request, or null when the session has no `completeUrl` or the request failed.
 */
export const MODULE_COMPLETED = 'prcTraining.moduleCompleted';

const PAUSE_KEY = 'prc-training-paused:';
const BUSY_CODE = 'prc_training_progress_busy';
const BUSY_RETRIES = 3;
const BUSY_RETRY_DELAY_MS = 200;

const stores = new Map();

function delay(ms) {
	return new Promise((resolve) => setTimeout(resolve, ms));
}

function createClientId() {
	if (typeof window !== 'undefined' && window.crypto?.randomUUID) {
		return window.crypto.randomUUID();
	}
	return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Session payload that `PRC\Primitives\Training\Session` printed for a module.
 *
 * @param {string} moduleId Module id.
 * @return {Object|null} Payload, or null when the module has no session on this page.
 */
export function readSession(moduleId) {
	const session = window.prcTrainingSessions?.[moduleId];
	return session && typeof session === 'object' ? session : null;
}

function pauseFlag(moduleId) {
	const key = PAUSE_KEY + moduleId;
	let fallback = false;
	return {
		get() {
			try {
				return window.sessionStorage.getItem(key) === '1';
			} catch {
				return fallback;
			}
		},
		set(paused) {
			fallback = Boolean(paused);
			try {
				if (paused) {
					window.sessionStorage.setItem(key, '1');
				} else {
					window.sessionStorage.removeItem(key);
				}
			} catch {
				// Storage can be blocked. Pause then lasts for this page only.
			}
		},
	};
}

async function post(url, nonce, data, keepalive = false) {
	const headers = { 'Content-Type': 'application/json' };
	if (nonce) {
		headers['X-WP-Nonce'] = nonce;
	}
	if (keepalive) {
		return window
			.fetch(url, {
				method: 'POST',
				headers,
				body: JSON.stringify(data),
				credentials: 'same-origin',
				keepalive: true,
			})
			.catch(() => null);
	}
	for (let attempt = 0; attempt <= BUSY_RETRIES; attempt++) {
		try {
			return await apiFetch({ url, method: 'POST', data, headers });
		} catch (error) {
			if (error?.code !== BUSY_CODE || attempt === BUSY_RETRIES) {
				return null;
			}
			await delay(BUSY_RETRY_DELAY_MS * (attempt + 1));
		}
	}
	return null;
}

function createWriteQueue(session) {
	const moduleId = session.moduleId;
	const clientId = createClientId();
	let pendingWrite = Promise.resolve();
	let writeVersion = 0;
	let pendingUnload = null;
	let pendingRestartVersion = 0;

	const enqueue = (task, { skippable = false } = {}) => {
		const version = ++writeVersion;
		const run = pendingWrite.then(() => {
			if (skippable && version !== writeVersion) {
				return null;
			}
			return task(version);
		});
		pendingWrite = run.then(
			() => undefined,
			() => undefined
		);
		return { run, version };
	};

	const trackUnload = (version, sendKeepalive, run) => {
		pendingRestartVersion = 0;
		pendingUnload = { version, send: sendKeepalive };
		void run.then((response) => {
			if (response !== null && pendingUnload?.version === version) {
				pendingUnload = null;
			}
		});
	};

	const save = (data, keepalive = false, { skippable = false } = {}) => {
		if (!session.progressUrl) {
			return Promise.resolve(null);
		}
		const send = (useKeepalive, seq) =>
			post(
				session.progressUrl,
				session.nonce,
				{ moduleId, ...data, clientId, seq },
				useKeepalive
			);
		// Keepalive runs during pagehide; send synchronously before teardown.
		if (keepalive) {
			return send(true, ++writeVersion);
		}
		const { run, version } = enqueue((seq) => send(false, seq), {
			skippable,
		});
		if (data.status === 'dismissed') {
			trackUnload(version, () => send(true, ++writeVersion), run);
		} else if (data.restart) {
			pendingUnload = null;
			pendingRestartVersion = version;
			void run.then((response) => {
				if (response !== null && pendingRestartVersion === version) {
					pendingRestartVersion = 0;
				}
			});
		}
		return run;
	};

	const saveStep = (index, extra = {}, keepalive = false) =>
		save({ status: 'in_progress', step: index, ...extra }, keepalive, {
			skippable: !extra.restart,
		});

	const complete = () => {
		pendingRestartVersion = 0;
		const send = (useKeepalive, seq) =>
			session.completeUrl
				? post(
						session.completeUrl,
						session.nonce,
						{ moduleId, clientId, seq },
						useKeepalive
					)
				: Promise.resolve(null);
		const { run, version } = enqueue((seq) => send(false, seq));
		if (session.completeUrl) {
			trackUnload(version, () => send(true, ++writeVersion), run);
		} else {
			pendingUnload = null;
		}
		return run;
	};

	const flushOnUnload = (isOpen, stepIndex) => {
		if (pendingUnload) {
			void pendingUnload.send();
		} else if (isOpen || pendingRestartVersion > 0) {
			void saveStep(
				stepIndex,
				pendingRestartVersion > 0 ? { restart: true } : {},
				true
			);
		}
	};

	return { save, saveStep, complete, flushOnUnload };
}

function createStore(session) {
	const moduleId = session.moduleId;
	const paused = pauseFlag(moduleId);
	const writes = createWriteQueue(session);
	const listeners = new Set();
	let state = initialState(session);
	let letGo = null;
	let hasPage = false;
	let claims = 0;
	let resumeOnClaim = false;

	const module = {
		id: moduleId,
		title: session.title ?? '',
		version: session.version ?? 1,
		screen: session.screen ?? null,
		autoStart: Boolean(session.autoStart),
		active: Boolean(session.active),
		media: session.media ?? {},
		data: session.data ?? {},
	};

	const dispatch = (action) => {
		const next = reduce(state, action);
		if (next === state) {
			return false;
		}
		state = next;
		listeners.forEach((listener) => listener());
		return true;
	};

	const releasePage = (used = true) => {
		hasPage = false;
		letGo?.(used);
		letGo = null;
	};

	const askForPage = (priority, preempt = false) => {
		releasePage(false);
		letGo = requestAttention({
			id: `training:${moduleId}`,
			priority,
			preempt,
			onGrant: () => {
				hasPage = true;
				dispatch({ type: 'grant', paused: paused.get() });
				if (isOpen()) {
					resumeOnClaim = false;
				}
			},
			// Another training that the user restarted takes the page. This
			// one stops where it is and continues on the next page load.
			onPreempt: () => {
				if (isOpen()) {
					actions.suspend(state.stepIndex);
				} else {
					actions.release();
				}
			},
		});
	};

	const isOpen = () =>
		state.status === STATUS.RUNNING || state.status === STATUS.PAUSED;

	if (typeof window !== 'undefined') {
		window.addEventListener('pagehide', () => {
			writes.flushOnUnload(isOpen(), state.stepIndex);
		});
	}

	const actions = {
		start(index = 0) {
			resumeOnClaim = false;
			if (!letGo) {
				askForPage(ATTENTION_PRIORITY.ACTIVE_TRAINING);
			}
			if (dispatch({ type: 'start', index })) {
				paused.set(false);
				void writes.saveStep(state.stepIndex);
			}
		},
		goTo(index) {
			if (dispatch({ type: 'goTo', index })) {
				void writes.saveStep(state.stepIndex);
			}
		},
		next() {
			actions.goTo(state.stepIndex + 1);
		},
		back() {
			actions.goTo(Math.max(0, state.stepIndex - 1));
		},
		pause() {
			if (dispatch({ type: 'pause' })) {
				paused.set(true);
			}
		},
		resume() {
			if (dispatch({ type: 'resume' })) {
				paused.set(false);
			}
		},
		suspend(index) {
			if (dispatch({ type: 'suspend', index })) {
				resumeOnClaim = false;
				paused.set(false);
				void writes.saveStep(state.stepIndex);
				releasePage();
			}
		},
		release() {
			resumeOnClaim = false;
			dispatch({ type: 'release' });
			releasePage(false);
		},
		dismiss() {
			if (dispatch({ type: 'dismiss' })) {
				resumeOnClaim = false;
				paused.set(false);
				void writes.save({ status: 'dismissed' });
				releasePage();
			}
		},
		complete() {
			if (!dispatch({ type: 'complete' })) {
				return;
			}
			resumeOnClaim = false;
			paused.set(false);
			releasePage();
			void writes
				.complete()
				.then((response) =>
					doAction(MODULE_COMPLETED, moduleId, response)
				);
		},
		restart() {
			resumeOnClaim = true;
			dispatch({ type: 'restart' });
			paused.set(false);
			void writes.saveStep(0, { restart: true });
			if (hasPage) {
				dispatch({ type: 'grant', paused: false });
			} else {
				// The user asked for this module, so it does not wait behind
				// an announcement card or another training.
				askForPage(ATTENTION_PRIORITY.ACTIVE_TRAINING, true);
			}
		},
	};

	const dropClaim = () => {
		if (claims <= 0) {
			return;
		}
		claims -= 1;
		if (claims > 0) {
			return;
		}
		const used = isOpen();
		if (used) {
			resumeOnClaim = true;
			dispatch({ type: 'suspend' });
		} else {
			dispatch({ type: 'release' });
		}
		releasePage(used);
	};

	return {
		module,
		actions,
		getState: () => state,
		subscribe(listener) {
			listeners.add(listener);
			return () => listeners.delete(listener);
		},
		/**
		 * Ask the arbiter for the page when stored progress says the module
		 * runs on load, or when an open session was unclaimed on unmount.
		 * Returns a release callback for this caller's claim.
		 */
		claim() {
			claims += 1;
			let active = true;
			const release = () => {
				if (!active) {
					return;
				}
				active = false;
				dropClaim();
			};
			if (claims > 1 || window !== window.top) {
				return release;
			}
			if (state.status !== STATUS.IDLE) {
				resumeOnClaim = false;
				return release;
			}
			if (letGo) {
				return release;
			}
			if (resumeOnClaim) {
				askForPage(ATTENTION_PRIORITY.ACTIVE_TRAINING);
			} else if (wantsRun(session)) {
				askForPage(
					module.autoStart
						? ATTENTION_PRIORITY.FIRST_VISIT
						: ATTENTION_PRIORITY.ACTIVE_TRAINING
				);
			}
			return release;
		},
	};
}

/**
 * The store for a module, created on first use.
 *
 * @param {string} moduleId Module id.
 * @return {Object|null} Store, or null when the module has no session on this page.
 */
export function getSessionStore(moduleId) {
	if (stores.has(moduleId)) {
		return stores.get(moduleId);
	}
	const session = readSession(moduleId);
	if (!session) {
		return null;
	}
	const store = createStore({ ...session, moduleId });
	stores.set(moduleId, store);
	return store;
}

/**
 * Forget every store. For unit tests and Storybook.
 */
export function resetSessionStores() {
	stores.clear();
}
