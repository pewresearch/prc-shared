import { findTarget } from './editor-canvas.js';

const queryDocument = (target) => findTarget([document], target);

function hasTarget(target) {
	if (typeof target === 'string') {
		return target !== '';
	}
	return Boolean(target?.anchor || target?.selector);
}

function querySafely(target, query) {
	if (!hasTarget(target)) {
		return null;
	}
	try {
		return query(target);
	} catch {
		return null;
	}
}

/**
 * The control Next clicks before it moves to the next step, or null.
 *
 * `clickOnNext` is a CSS selector or `{ anchor, selector }`. When it is not
 * set, `advanceOnClick` clicks the highlighted element.
 *
 * @param {Object}       step               Training step.
 * @param {Element|null} highlightedElement Step target.
 * @param {Function}     [query]            Target lookup.
 * @return {Element|null} Control to click.
 */
export function resolveNextClickTarget(
	step,
	highlightedElement,
	query = queryDocument
) {
	if (hasTarget(step?.clickOnNext)) {
		return querySafely(step.clickOnNext, query);
	}

	if (step?.advanceOnClick && highlightedElement) {
		return highlightedElement;
	}

	return null;
}

/**
 * The control Back clicks before it moves to the previous step, or null.
 *
 * @param {Object}   step    Training step. `clickOnBack` is a CSS selector or
 *                           `{ anchor, selector }`.
 * @param {Function} [query] Target lookup.
 * @return {Element|null} Control to click.
 */
export function resolveBackClickTarget(step, query = queryDocument) {
	return querySafely(step?.clickOnBack, query);
}
