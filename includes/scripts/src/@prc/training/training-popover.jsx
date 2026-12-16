/**
 * WordPress Dependencies
 */
import { Button, Popover } from '@wordpress/components';
import { useInstanceId } from '@wordpress/compose';
import { createPortal, useEffect, useRef, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal Dependencies
 */
import { MediaPoster, VideoModal } from './media';

export const POPOVER_PLACEMENT = {
	top: 'top',
	right: 'right-start',
	bottom: 'bottom-start',
	left: 'left-start',
};

const VALID_PLACEMENTS = new Set([
	'top',
	'top-start',
	'top-end',
	'right',
	'right-start',
	'right-end',
	'bottom',
	'bottom-start',
	'bottom-end',
	'left',
	'left-start',
	'left-end',
	'overlay',
]);

export function resolvePlacement(side) {
	if (Object.hasOwn(POPOVER_PLACEMENT, side)) {
		return POPOVER_PLACEMENT[side];
	}
	if (VALID_PLACEMENTS.has(side)) {
		return side;
	}
	return POPOVER_PLACEMENT.bottom;
}

/**
 * The card for one training step: title, body, optional video poster, progress,
 * and the Back, Next or Done, Pause, and Skip buttons. A button shows only
 * when its handler is set.
 *
 * With an `anchor` the card points at it. Without one the card sits in the
 * center of the page.
 *
 * @param {Object}      props
 * @param {Object|null} [props.anchor]      Element or virtual element to point at.
 * @param {string}      props.title         Step title.
 * @param {string}      [props.description] Step copy. Line breaks are kept.
 * @param {*}           [props.children]    Extra content under the description.
 * @param {Object|null} [props.media]       Resolved media (`resolveMedia()`).
 * @param {string}      [props.side]        `top`, `right`, `bottom`, `left`, or a `Popover` placement.
 * @param {number}      [props.position]    1-based step number.
 * @param {number}      [props.total]       Step count.
 * @param {boolean}     [props.isLast]      Show Done in place of Next.
 * @param {string}      [props.nextLabel]   Label for the primary button.
 * @param {Function}    [props.onNext]      Next or Done.
 * @param {Function}    [props.onBack]      Back.
 * @param {Function}    [props.onPause]     Pause. Escape also calls it.
 * @param {Function}    [props.onSkip]      Skip the training.
 * @param {string}      [props.className]   Extra class on the card.
 */
export function TrainingPopover({
	anchor = null,
	title,
	description,
	children,
	media = null,
	side = 'bottom',
	position,
	total,
	isLast = false,
	nextLabel,
	onNext,
	onBack,
	onPause,
	onSkip,
	className,
}) {
	const id = useInstanceId(TrainingPopover, 'prc-training-popover');
	const primaryRef = useRef(null);
	const posterRef = useRef(null);
	const [videoOpen, setVideoOpen] = useState(false);
	const titleId = `${id}-title`;
	const bodyId = `${id}-body`;
	const onEscape = onPause || onSkip;

	useEffect(() => {
		// Runs after the Popover places itself, so focus does not scroll the page.
		const timer = window.setTimeout(
			() => primaryRef.current?.focus({ preventScroll: true }),
			0
		);
		return () => window.clearTimeout(timer);
	}, []);

	const card = (
		<div className="prc-training-popover__card">
			<div className="prc-training-popover__header">
				<h2 id={titleId} className="prc-training-popover__title">
					{title}
				</h2>
				{onSkip ? (
					<Button
						className="prc-training-popover__skip"
						variant="link"
						onClick={onSkip}
					>
						{__('Skip', 'prc-shared')}
					</Button>
				) : null}
			</div>
			<div id={bodyId} className="prc-training-popover__body">
				{description ? (
					<p className="prc-training-popover__description">
						{description}
					</p>
				) : null}
				{children}
			</div>
			{media ? (
				<div ref={posterRef} className="prc-training-popover__media">
					<MediaPoster
						media={media}
						title={title}
						onOpen={() => setVideoOpen(true)}
					/>
				</div>
			) : null}
			<div className="prc-training-popover__footer">
				{position && total ? (
					<span className="prc-training-popover__progress">
						{sprintf(
							/* translators: 1: step number, 2: step count */
							__('%1$d of %2$d', 'prc-shared'),
							position,
							total
						)}
					</span>
				) : null}
				<div className="prc-training-popover__actions">
					{onPause ? (
						<Button
							className="prc-training-popover__pause"
							variant="tertiary"
							size="compact"
							onClick={onPause}
						>
							{__('Pause', 'prc-shared')}
						</Button>
					) : null}
					{onBack ? (
						<Button
							className="prc-training-popover__back"
							variant="secondary"
							size="compact"
							onClick={onBack}
						>
							{__('Back', 'prc-shared')}
						</Button>
					) : null}
					{onNext ? (
						<Button
							ref={primaryRef}
							className="prc-training-popover__next"
							variant="primary"
							size="compact"
							onClick={onNext}
						>
							{nextLabel ||
								(isLast
									? __('Done', 'prc-shared')
									: __('Next', 'prc-shared'))}
						</Button>
					) : null}
				</div>
			</div>
		</div>
	);

	const classes = ['prc-training-popover', className]
		.filter(Boolean)
		.join(' ');
	const dialogProps = {
		role: 'dialog',
		'aria-labelledby': titleId,
		'aria-describedby': bodyId,
	};

	const video = videoOpen ? (
		<VideoModal
			title={title}
			media={media}
			onClose={() => {
				setVideoOpen(false);
				posterRef.current?.querySelector('button')?.focus();
			}}
		/>
	) : null;

	if (!anchor) {
		return (
			<>
				{createPortal(
					// The card is a dialog; Escape is its close key.
					// eslint-disable-next-line jsx-a11y/no-static-element-interactions, jsx-a11y/no-noninteractive-element-interactions
					<div
						{...dialogProps}
						className={`${classes} is-centered`}
						onKeyDown={(event) => {
							if (event.key === 'Escape' && onEscape) {
								event.stopPropagation();
								onEscape();
							}
						}}
					>
						{card}
					</div>,
					document.body
				)}
				{video}
			</>
		);
	}

	return (
		<>
			<Popover
				{...dialogProps}
				className={classes}
				anchor={anchor}
				placement={resolvePlacement(side)}
				offset={14}
				noArrow={false}
				shift
				resize={false}
				focusOnMount={false}
				onClose={onEscape}
				onFocusOutside={() => {}}
			>
				{card}
			</Popover>
			{video}
		</>
	);
}
