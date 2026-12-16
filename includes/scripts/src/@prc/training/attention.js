/**
 * One voice at a time. The welcome modal, a training tour, and an announcement
 * card each ask for the page before they show. The arbiter grants one request
 * at a time, lowest `priority` first.
 *
 * The first grant waits for DOM ready plus one task, so every script on the
 * page can ask before the arbiter chooses.
 */

/** Priorities the platform uses. A lower number goes first. */
export const ATTENTION_PRIORITY = {
	ACTIVE_TRAINING: 0,
	WELCOME: 10,
	FIRST_VISIT: 20,
	ANNOUNCEMENT: 30,
};

let queue = [];
let holder = null;
let shown = 0;
let ready = false;
let waiting = false;
let sequence = 0;

function flush() {
	if (!ready || holder) {
		return;
	}
	queue.sort((a, b) => a.priority - b.priority || a.order - b.order);
	while (queue.length > 0) {
		const next = queue.shift();
		if (next.yields && shown > 0) {
			next.onDrop?.();
			continue;
		}
		holder = next;
		shown += 1;
		next.onGrant?.();
		return;
	}
}

function waitForReady() {
	if (ready || waiting) {
		return;
	}
	waiting = true;
	const settle = () =>
		setTimeout(() => {
			ready = true;
			flush();
		}, 0);
	if (typeof document !== 'undefined' && document.readyState === 'loading') {
		document.addEventListener('DOMContentLoaded', settle, { once: true });
	} else {
		settle();
	}
}

/**
 * Ask for the page.
 *
 * @param {Object}   request
 * @param {string}   request.id          Name for debugging.
 * @param {number}   [request.priority]  Lower goes first. Default 50.
 * @param {boolean}  [request.yields]    Drop the request when something else showed
 *                                       on this page load before its turn.
 * @param {boolean}  [request.preempt]   Ask the request that owns the page to give
 *                                       it up now. For something the user asked
 *                                       for, such as a restarted training.
 * @param {Function} [request.onGrant]   Called when the request owns the page.
 * @param {Function} [request.onDrop]    Called when a `yields` request is dropped.
 * @param {Function} [request.onPreempt] Called when a `preempt` request wants the
 *                                       page that this request owns. Close the UI
 *                                       and call `release()`. A request without
 *                                       it keeps the page.
 * @return {Function} `release( used = true )`. Call it when the UI closes. Pass
 *                    `false` when the request showed nothing.
 */
export function requestAttention({
	id,
	priority = 50,
	yields = false,
	preempt = false,
	onGrant,
	onDrop,
	onPreempt,
}) {
	const request = {
		id,
		priority,
		yields,
		onGrant,
		onDrop,
		onPreempt,
		order: sequence++,
	};
	queue.push(request);
	if (preempt && holder) {
		holder.onPreempt?.();
	}
	if (ready) {
		flush();
	} else {
		waitForReady();
	}

	let released = false;
	return function release(used = true) {
		if (released) {
			return;
		}
		released = true;
		queue = queue.filter((item) => item !== request);
		if (holder !== request) {
			return;
		}
		holder = null;
		if (!used) {
			shown -= 1;
		}
		flush();
	};
}

/**
 * Id of the request that owns the page, or null.
 *
 * @return {string|null} Holder id.
 */
export function attentionHolder() {
	return holder?.id ?? null;
}

/**
 * Forget every request. For unit tests.
 *
 * @param {Object}  [options]
 * @param {boolean} [options.ready] Start in the ready state.
 */
export function resetAttention({ ready: startReady = false } = {}) {
	queue = [];
	holder = null;
	shown = 0;
	ready = startReady;
	waiting = false;
	sequence = 0;
}
