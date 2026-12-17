/**
 * Stable training anchors: named elements that steps and help tips point at.
 *
 * An anchor is registered in this registry and also carries the
 * `data-prc-training-anchor` attribute, so a lookup still finds it in a
 * document the registry does not see (for example a second copy of this
 * package, or markup rendered outside React).
 */
export const ANCHOR_ATTRIBUTE = 'data-prc-training-anchor';

const registry = new Map();
const listeners = new Set();

function notify() {
	listeners.forEach((listener) => listener());
}

/**
 * Attribute selector for one anchor id.
 *
 * @param {string} id Anchor id.
 * @return {string} CSS selector.
 */
export function anchorSelector(id) {
	return `[${ANCHOR_ATTRIBUTE}="${String(id).replace(/["\\]/g, '\\$&')}"]`;
}

/**
 * Register `element` as anchor `id` and stamp the anchor attribute on it.
 *
 * @param {string}  id      Anchor id.
 * @param {Element} element Element.
 * @return {Function} Removes the registration.
 */
export function registerAnchor(id, element) {
	if (!id || !element) {
		return () => {};
	}
	element.setAttribute?.(ANCHOR_ATTRIBUTE, id);
	let elements = registry.get(id);
	if (!elements) {
		elements = new Set();
		registry.set(id, elements);
	}
	elements.add(element);
	notify();

	return () => {
		const current = registry.get(id);
		if (!current?.delete(element)) {
			return;
		}
		if (current.size === 0) {
			registry.delete(id);
		}
		notify();
	};
}

/**
 * Call `listener` when an anchor registers or unregisters.
 *
 * @param {Function} listener Listener.
 * @return {Function} Unsubscribe.
 */
export function subscribeAnchors(listener) {
	listeners.add(listener);
	return () => listeners.delete(listener);
}

/**
 * Element for anchor `id` in one of `docs`, or null.
 *
 * A registered element that is still on the page wins. Otherwise the first
 * element with the anchor attribute, searching `docs` in order.
 *
 * @param {Document[]} docs Documents to search.
 * @param {string}     id   Anchor id.
 * @return {Element|null} Anchor element.
 */
export function findAnchor(docs, id) {
	if (typeof id !== 'string' || id === '') {
		return null;
	}
	for (const element of registry.get(id) ?? []) {
		if (element.isConnected && docs.includes(element.ownerDocument)) {
			return element;
		}
	}
	const selector = anchorSelector(id);
	for (const doc of docs) {
		const element = doc.querySelector(selector);
		if (element) {
			return element;
		}
	}
	return null;
}
