/**
 * WordPress Dependencies
 */
import { Button } from '@wordpress/components';
import { createPortal } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

const PLACEMENTS = ['bottom-end', 'bottom-center', 'bottom-start'];

/**
 * Small fixed bar that shows while a training is paused.
 *
 * @param {Object}   props
 * @param {string}   props.title       Training module title.
 * @param {Function} props.onResume    Resume the training.
 * @param {Function} [props.onDismiss] End the training. Omit to hide the button.
 * @param {string}   [props.placement] Corner of the screen: `bottom-end` (default),
 *                                     `bottom-center`, or `bottom-start`. Pick the one
 *                                     that does not cover a control of the screen.
 */
export function PausedPill({
	title,
	onResume,
	onDismiss,
	placement = 'bottom-end',
}) {
	return createPortal(
		<div
			className={`prc-training-paused-pill prc-training-paused-pill--${
				PLACEMENTS.includes(placement) ? placement : PLACEMENTS[0]
			}`}
			role="status"
			aria-live="polite"
		>
			<span className="prc-training-paused-pill__label">
				{title
					? sprintf(
							/* translators: %s: training module title */
							__('Training paused: %s', 'prc-shared'),
							title
						)
					: __('Training paused', 'prc-shared')}
			</span>
			<Button
				className="prc-training-paused-pill__resume"
				variant="primary"
				size="compact"
				onClick={onResume}
			>
				{__('Resume', 'prc-shared')}
			</Button>
			{onDismiss ? (
				<Button
					className="prc-training-paused-pill__dismiss"
					variant="tertiary"
					size="compact"
					onClick={onDismiss}
				>
					{__('End training', 'prc-shared')}
				</Button>
			) : null}
		</div>,
		document.body
	);
}
