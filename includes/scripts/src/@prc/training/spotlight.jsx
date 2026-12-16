/**
 * WordPress Dependencies
 */
import { createPortal } from '@wordpress/element';

const PADDING = 6;
const RADIUS = 4;

function holePath(box, padding, radius) {
	const x = box.left - padding;
	const y = box.top - padding;
	const width = box.width + padding * 2;
	const height = box.height + padding * 2;
	const r = Math.max(0, Math.min(radius, width / 2, height / 2));
	return (
		`M${x + r},${y} h${width - r * 2} a${r},${r} 0 0 1 ${r},${r} ` +
		`v${height - r * 2} a${r},${r} 0 0 1 -${r},${r} ` +
		`h-${width - r * 2} a${r},${r} 0 0 1 -${r},-${r} ` +
		`v-${height - r * 2} a${r},${r} 0 0 1 ${r},-${r} z`
	);
}

/**
 * Dim the page and cut a hole around one box.
 *
 * The dimmed area takes clicks, so only the highlighted control can be used.
 * With `passThrough`, the dimmed area lets clicks through: use it while the
 * next target is not on the page yet.
 *
 * @param {Object}      props
 * @param {Object|null} props.box              `{ top, left, width, height }` in viewport
 *                                             pixels, or null to dim the whole page.
 * @param {boolean}     [props.blockTarget]    Block clicks on the highlighted box too.
 * @param {boolean}     [props.passThrough]    Let clicks through the dimmed area.
 * @param {number}      [props.padding]        Space around the box, in pixels.
 * @param {number}      [props.radius]         Corner radius of the hole, in pixels.
 * @param {Function}    [props.onOverlayClick] Called on a click on the dimmed area.
 */
export function Spotlight({
	box,
	blockTarget = false,
	passThrough = false,
	padding = PADDING,
	radius = RADIUS,
	onOverlayClick,
}) {
	const hasHole = Boolean(box && box.width > 0 && box.height > 0);
	// One rectangle far larger than any viewport, so a resize needs no redraw.
	const page = 'M-50000,-50000 h100000 v100000 h-100000 z';
	const hole = hasHole ? holePath(box, padding, radius) : '';
	const classes = ['prc-training-spotlight'];
	if (passThrough) {
		classes.push('is-pass-through');
	}

	return createPortal(
		<svg
			className={classes.join(' ')}
			aria-hidden="true"
			focusable="false"
			preserveAspectRatio="none"
		>
			<path
				className="prc-training-spotlight__dim"
				d={`${page} ${hole}`}
				fillRule="evenodd"
				onClick={onOverlayClick}
			/>
			{hasHole && blockTarget ? (
				<path className="prc-training-spotlight__block" d={hole} />
			) : null}
		</svg>,
		document.body
	);
}
