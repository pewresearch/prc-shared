/**
 * WordPress Dependencies
 */
import { useEffect, useMemo, useState } from '@wordpress/element';

/**
 * Internal Dependencies
 */
import { findAnchor, subscribeAnchors } from './anchors';
import { sameBox, targetBox } from './canvas-target';
import { canvasDocuments, findTarget } from './editor-canvas';

const DEFAULT_WAIT_MS = 8000;
const POLL_MS = 100;

export const TARGET = {
	WAITING: 'waiting',
	FOUND: 'found',
	MISSING: 'missing',
};

function warnMissing(stepId, anchor, selector, waitMs) {
	if (process.env.NODE_ENV === 'production') {
		return;
	}
	// eslint-disable-next-line no-console
	console.warn(
		`[prc-training] Step "${stepId}" has no target after ${waitMs} ms (anchor: ${
			anchor ?? 'none'
		}, selector: ${selector ?? 'none'}). The tour skips it.`
	);
}

/**
 * The element a step points at, in wp-admin or in the editor canvas iframe.
 *
 * The step's `anchor` (a training anchor id) resolves first. Its `selector`
 * is the fallback. `status` is `waiting` until one of them matches, then
 * `found`. After `waitMs` without a match it is `missing`, with a development
 * warning. A step with neither is `found` with a null element. When the
 * element leaves the page, the wait starts again.
 *
 * @param {Object|null} step      Step, or null for no step.
 * @param {*}           [stepKey] Changes when the step changes. Restarts the wait.
 * @return {{element: Element|null, status: string}} Target.
 */
export function useStepTarget(step, stepKey) {
	const anchor = step?.anchor || null;
	const selector = step?.selector || null;
	const stepId = step?.id;
	const waitMs = step?.waitMs ?? DEFAULT_WAIT_MS;
	const hasStep = Boolean(step);
	const [target, setTarget] = useState({
		element: null,
		status: TARGET.WAITING,
		key: undefined,
	});

	useEffect(() => {
		if (!hasStep) {
			return undefined;
		}
		if (!anchor && !selector) {
			setTarget({ element: null, status: TARGET.FOUND, key: stepKey });
			return undefined;
		}

		let waitingSince = Date.now();
		let current = null;
		let matchedAnchor = false;
		let status = TARGET.WAITING;

		const publish = (element, next) => {
			if (element === current && next === status) {
				return;
			}
			current = element;
			status = next;
			setTarget({ element, status: next, key: stepKey });
		};

		const tick = () => {
			if (current?.isConnected) {
				if (!anchor || matchedAnchor) {
					return;
				}
				const anchored = findAnchor(
					[document, ...canvasDocuments()],
					anchor
				);
				if (anchored) {
					matchedAnchor = true;
					publish(anchored, TARGET.FOUND);
				}
				return;
			}
			const docs = [document, ...canvasDocuments()];
			const anchored = anchor ? findAnchor(docs, anchor) : null;
			const found =
				anchored ?? (selector ? findTarget(docs, selector) : null);
			if (found) {
				matchedAnchor = Boolean(anchored);
				publish(found, TARGET.FOUND);
				return;
			}
			if (current) {
				waitingSince = Date.now();
				matchedAnchor = false;
				publish(null, TARGET.WAITING);
				return;
			}
			if (
				status === TARGET.WAITING &&
				Date.now() - waitingSince >= waitMs
			) {
				publish(null, TARGET.MISSING);
				warnMissing(stepId, anchor, selector, waitMs);
			}
		};

		setTarget({ element: null, status: TARGET.WAITING, key: stepKey });
		tick();
		const timer = window.setInterval(tick, POLL_MS);
		const unsubscribe = anchor ? subscribeAnchors(tick) : null;
		return () => {
			window.clearInterval(timer);
			unsubscribe?.();
		};
	}, [hasStep, stepKey, stepId, anchor, selector, waitMs]);

	// A state update from the last step can still be in place for one render.
	if (!hasStep || target.key !== stepKey) {
		return { element: null, status: TARGET.WAITING };
	}
	return { element: target.element, status: target.status };
}

/**
 * Box of an element in top-document viewport pixels. It follows scrolls,
 * resizes, and layout changes.
 *
 * @param {Element|null} element Element, or null.
 * @return {{top: number, left: number, width: number, height: number}|null} Box.
 */
export function useTargetBox(element) {
	const [box, setBox] = useState(null);

	useEffect(() => {
		if (!element) {
			setBox(null);
			return undefined;
		}
		let frame = 0;
		let last = null;
		const measure = () => {
			if (element.isConnected) {
				const next = targetBox(element);
				if (!sameBox(last, next)) {
					last = next;
					setBox(next);
				}
			}
			frame = window.requestAnimationFrame(measure);
		};
		measure();
		return () => window.cancelAnimationFrame(frame);
	}, [element]);

	return element ? box : null;
}

/**
 * Anchor for `@wordpress/components` `Popover` that points at an element in
 * wp-admin or in the editor canvas iframe.
 *
 * @param {Element|null} element Element, or null.
 * @return {Object|null} Virtual anchor, or null.
 */
export function usePopoverAnchor(element) {
	return useMemo(() => {
		if (!element) {
			return null;
		}
		return {
			getBoundingClientRect() {
				const { top, left, width, height } = targetBox(element);
				return {
					x: left,
					y: top,
					top,
					left,
					width,
					height,
					right: left + width,
					bottom: top + height,
				};
			},
			contextElement:
				element.ownerDocument === document ? element : undefined,
		};
	}, [element]);
}
