/**
 * Target lookups that reach into the block editor canvas iframe.
 */
import { findAnchor } from './anchors.js';

export const EDITOR_CANVAS = 'iframe[name="editor-canvas"]';

/**
 * Documents of the editor canvas iframes on this page.
 *
 * @return {Document[]} Canvas documents.
 */
export function canvasDocuments() {
	const docs = [];
	document.querySelectorAll(EDITOR_CANVAS).forEach((iframe) => {
		try {
			if (iframe.contentDocument?.body) {
				docs.push(iframe.contentDocument);
			}
		} catch {
			// A cross-origin frame is not an editor canvas.
		}
	});
	return docs;
}

function findSelector(docs, selector) {
	if (typeof selector !== 'string' || selector === '') {
		return null;
	}
	for (const doc of docs) {
		try {
			const target = doc.querySelector(selector);
			if (target) {
				return target;
			}
		} catch {
			return null;
		}
	}
	return null;
}

/**
 * Lookup target of a step or help tip: its selector when it has no anchor,
 * `{ anchor, selector }` when it has one, or null when it has neither.
 *
 * @param {Object|null} item Step or help tip.
 * @return {string|{anchor: string, selector: string|null}|null} Target.
 */
export function stepTarget(item) {
	const anchor = item?.anchor || null;
	const selector = item?.selector || null;
	if (anchor) {
		return { anchor, selector };
	}
	return selector;
}

/**
 * First element for `target`, searching `docs` in order.
 *
 * `target` is a CSS selector, or `{ anchor, selector }`. The anchor resolves
 * first in every document. The selector is the fallback.
 *
 * @param {Document[]}                                  docs   Documents to search.
 * @param {string|{anchor?: string, selector?: string}} target Selector or target.
 * @return {Element|null} Match, or null for no match or an invalid selector.
 */
export function findTarget(docs, target) {
	if (typeof target === 'string') {
		return findSelector(docs, target);
	}
	return (
		findAnchor(docs, target?.anchor) ?? findSelector(docs, target?.selector)
	);
}

/**
 * First match in wp-admin, then in the editor canvas.
 *
 * @param {string|{anchor?: string, selector?: string}} target Selector or target.
 * @return {Element|null} Match.
 */
export function queryAdminOrCanvas(target) {
	return findTarget([document, ...canvasDocuments()], target);
}
