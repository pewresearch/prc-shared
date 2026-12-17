import { stepTarget } from './editor-canvas.js';

/**
 * Highest step at or before `upTo` whose anchor or selector matches now, or -1.
 *
 * @param {{step: Object}[]} matching Steps on this screen.
 * @param {number}           upTo     Last step index to check.
 * @param {Function}         query    Target lookup. See `stepTarget`.
 * @return {number} Step index, or -1.
 */
export function highestResolvableStep(matching, upTo, query) {
	for (let index = Math.min(upTo, matching.length - 1); index >= 0; index--) {
		const target = stepTarget(matching[index]?.step);
		if (target && query(target)) {
			return index;
		}
	}
	return -1;
}

/**
 * Step to resume on after a reload, which can reset page state that a later
 * step needs. Waits for the stored step. Once an earlier step can show, the
 * stored step gets `graceMs` more, then the earlier step is used.
 *
 * @param {{step: Object}[]} matching          Steps on this screen.
 * @param {number}           start             Stored step index.
 * @param {Object}           options
 * @param {Function}         options.query     Target lookup. See `stepTarget`.
 * @param {number}           [options.graceMs] Wait after an earlier step shows.
 * @param {AbortSignal}      [options.signal]  Cancels the wait when aborted.
 * @return {Promise<number>} Step index to start on, or -1 when aborted.
 */
export function resumeStep(matching, start, { query, graceMs = 1000, signal }) {
	const stored = matching[start]?.step;
	if (!stepTarget(stored)) {
		return Promise.resolve(signal?.aborted ? -1 : start);
	}
	const limit = stored.waitMs ?? 8000;
	const startedAt = Date.now();
	let earlierAt = null;

	return new Promise((resolve) => {
		let timer = null;
		const finish = (value) => {
			if (timer !== null) {
				clearTimeout(timer);
				timer = null;
			}
			signal?.removeEventListener('abort', onAbort);
			resolve(value);
		};
		const onAbort = () => finish(-1);
		if (signal?.aborted) {
			resolve(-1);
			return;
		}
		signal?.addEventListener('abort', onAbort, { once: true });

		const tick = () => {
			if (signal?.aborted) {
				finish(-1);
				return;
			}
			const found = highestResolvableStep(matching, start, query);
			if (found === start) {
				finish(start);
				return;
			}
			const now = Date.now();
			if (found >= 0 && earlierAt === null) {
				earlierAt = now;
			}
			if (earlierAt !== null && now - earlierAt >= graceMs) {
				finish(found);
				return;
			}
			if (now - startedAt >= limit) {
				finish(found >= 0 ? found : start);
				return;
			}
			timer = setTimeout(tick, 100);
		};
		tick();
	});
}
