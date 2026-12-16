/**
 * WordPress Dependencies
 */
import { Modal } from '@wordpress/components';
import { useReducedMotion } from '@wordpress/compose';
import { useEffect, useRef } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Media for a step or help tip.
 *
 * A step names its media by key (`media: 'data-table'`). PHP resolves each key
 * to URLs in the session payload (`PRC\Primitives\Training\Media`). A step can
 * also carry the resolved object.
 *
 * @param {Object}             module Session module (`useTrainingSession().module`).
 * @param {string|Object|null} media  Media key or resolved media.
 * @return {Object|null} Resolved media with a `videoUrl`, or null.
 */
export function resolveMedia(module, media) {
	const resolved = typeof media === 'string' ? module?.media?.[media] : media;
	return resolved?.videoUrl && resolved?.posterUrl ? resolved : null;
}

/**
 * The GIF poster. With reduced motion, a canvas shows the first frame only.
 *
 * @param {Object} props
 * @param {Object} props.media Resolved media.
 */
function PosterImage({ media }) {
	const reduceMotion = useReducedMotion();
	const canvasRef = useRef(null);
	const { posterUrl, posterWidth, posterHeight, alt } = media;

	useEffect(() => {
		if (!reduceMotion) {
			return undefined;
		}
		let cancelled = false;
		const image = new window.Image();
		image.onload = () => {
			const canvas = canvasRef.current;
			if (cancelled || !canvas) {
				return;
			}
			canvas.width = image.naturalWidth;
			canvas.height = image.naturalHeight;
			// drawImage paints the first frame of an animated GIF.
			canvas.getContext('2d')?.drawImage(image, 0, 0);
		};
		image.src = posterUrl;
		return () => {
			cancelled = true;
		};
	}, [reduceMotion, posterUrl]);

	const size = {
		width: posterWidth || undefined,
		height: posterHeight || undefined,
	};

	if (reduceMotion) {
		return (
			<canvas
				ref={canvasRef}
				className="prc-training-media-poster__image"
				role="img"
				aria-label={alt}
				{...size}
			/>
		);
	}

	return (
		<img
			className="prc-training-media-poster__image"
			src={posterUrl}
			alt={alt}
			{...size}
		/>
	);
}

/**
 * The poster as a button that opens the video.
 *
 * @param {Object}   props
 * @param {Object}   props.media  Resolved media.
 * @param {string}   props.title  Step or tip title, for the button label.
 * @param {Function} props.onOpen Called on click.
 */
export function MediaPoster({ media, title, onOpen }) {
	return (
		<button
			type="button"
			className="prc-training-media-poster"
			aria-label={sprintf(
				/* translators: %s: help tip or training step title */
				__('Play video: %s', 'prc-shared'),
				title
			)}
			onClick={onOpen}
		>
			<PosterImage media={media} />
			<span
				className="prc-training-media-poster__play"
				aria-hidden="true"
			/>
		</button>
	);
}

/**
 * Video in a `Modal`. It sits above a running training popover.
 *
 * @param {Object}   props
 * @param {string}   props.title   Modal title.
 * @param {Object}   props.media   Resolved media.
 * @param {Function} props.onClose Close handler.
 */
export function VideoModal({ title, media, onClose }) {
	const reduceMotion = useReducedMotion();

	return (
		<Modal
			className="prc-training-video-modal"
			overlayClassName="prc-training-video-modal__overlay"
			title={title}
			size="large"
			onRequestClose={onClose}
		>
			{/* eslint-disable-next-line jsx-a11y/media-has-caption -- captions are optional per step; the track renders when registered. */}
			<video
				className="prc-training-video-modal__video"
				controls
				autoPlay={!reduceMotion}
				playsInline
				preload="metadata"
			>
				<source src={media.videoUrl} type={media.videoMime} />
				{media.captionsUrl ? (
					<track
						kind="captions"
						src={media.captionsUrl}
						srcLang={document.documentElement.lang || 'en'}
						label={__('Captions', 'prc-shared')}
						default
					/>
				) : null}
			</video>
		</Modal>
	);
}
