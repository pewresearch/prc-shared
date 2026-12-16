/**
 * Viewport box of `target`, a node inside `frame`, clipped to the frame.
 *
 * @param {HTMLIFrameElement} frame  Canvas iframe.
 * @param {Element}           target Node in the canvas.
 * @return {{top: number, left: number, width: number, height: number}} Box in top-document pixels.
 */
export function canvasBox(frame, target) {
	const outer = frame.getBoundingClientRect();
	const inner = target.getBoundingClientRect();
	const originTop = outer.top + frame.clientTop;
	const originLeft = outer.left + frame.clientLeft;
	const top = Math.max(outer.top, originTop + inner.top);
	const left = Math.max(outer.left, originLeft + inner.left);
	const bottom = Math.min(outer.bottom, originTop + inner.bottom);
	const right = Math.min(outer.right, originLeft + inner.right);
	return {
		top,
		left,
		width: Math.max(0, right - left),
		height: Math.max(0, bottom - top),
	};
}

/**
 * The iframe that holds `target`, or null for a node in the top document.
 *
 * @param {Element} target Node.
 * @return {HTMLIFrameElement|null} Frame element.
 */
export function frameOf(target) {
	return target?.ownerDocument?.defaultView?.frameElement ?? null;
}

/**
 * Box of `target` in top-document viewport pixels. A node in the editor
 * canvas iframe is offset by the iframe and clipped to it.
 *
 * @param {Element} target Node in wp-admin or in the editor canvas.
 * @return {{top: number, left: number, width: number, height: number}} Box.
 */
export function targetBox(target) {
	const frame = frameOf(target);
	if (frame) {
		return canvasBox(frame, target);
	}
	const { top, left, width, height } = target.getBoundingClientRect();
	return { top, left, width, height };
}

/**
 * Whether two boxes are the same to the pixel.
 *
 * @param {Object|null} a Box.
 * @param {Object|null} b Box.
 * @return {boolean} True when equal.
 */
export function sameBox(a, b) {
	if (!a || !b) {
		return a === b;
	}
	return (
		Math.round(a.top) === Math.round(b.top) &&
		Math.round(a.left) === Math.round(b.left) &&
		Math.round(a.width) === Math.round(b.width) &&
		Math.round(a.height) === Math.round(b.height)
	);
}
