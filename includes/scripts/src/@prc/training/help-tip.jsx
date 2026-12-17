/**
 * WordPress Dependencies
 */
import { Popover } from '@wordpress/components';
import { useInstanceId } from '@wordpress/compose';
import {
	createRoot,
	useCallback,
	useEffect,
	useRef,
	useState,
} from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';

/**
 * Internal Dependencies
 */
import { findAnchor, subscribeAnchors } from './anchors';
import {
	EDITOR_CANVAS,
	canvasDocuments,
	findTarget,
	stepTarget,
} from './editor-canvas';
import { MediaPoster, VideoModal } from './media';
import { resolvePlacement } from './training-popover';

const HOST_CLASS = 'prc-training-help-tip';
const STYLE_ID = 'prc-training-help-tip-style';
const CLOSE_DELAY_MS = 200;

const INSERT_POSITION = {
	after: 'afterend',
	before: 'beforebegin',
	start: 'afterbegin',
	end: 'beforeend',
};

// The icon can sit inside the editor canvas iframe, which does not load the package CSS.
const ICON_CSS = `
.${HOST_CLASS}__host { display: contents; }
.${HOST_CLASS} { display: inline-flex; vertical-align: middle; margin-inline: 4px; line-height: 0; }
.${HOST_CLASS}__icon { display: inline-flex; align-items: center; justify-content: center; width: 20px; height: 20px; margin: 0; padding: 0; border: 0; border-radius: 50%; background: transparent; color: var(--wp-admin-theme-color, #3858e9); cursor: help; }
.${HOST_CLASS}__icon:hover, .${HOST_CLASS}__icon[aria-expanded="true"] { background: rgba(56, 88, 233, 0.12); }
.${HOST_CLASS}__icon:focus-visible { outline: 2px solid var(--wp-admin-theme-color, #3858e9); outline-offset: 1px; }
.${HOST_CLASS}__icon svg { width: 18px; height: 18px; fill: currentColor; }
`;

function InfoIcon() {
	return (
		<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false">
			<path d="M12 3.2a8.8 8.8 0 1 0 0 17.6 8.8 8.8 0 0 0 0-17.6Zm0 16.1a7.3 7.3 0 1 1 0-14.6 7.3 7.3 0 0 1 0 14.6ZM11.2 10h1.6v6.5h-1.6V10Zm0-2.9h1.6v1.6h-1.6V7.1Z" />
		</svg>
	);
}

function injectIconStyle(doc) {
	if (doc.getElementById(STYLE_ID)) {
		return;
	}
	const style = doc.createElement('style');
	style.id = STYLE_ID;
	style.textContent = ICON_CSS;
	(doc.head || doc.body).appendChild(style);
}

/**
 * An "i" button with a tooltip. Hover or focus shows the tooltip. Click pins it
 * open and moves focus into it, so keyboard users can reach the poster.
 *
 * @param {Object}      props
 * @param {string}      props.title         Tip title.
 * @param {string}      [props.description] Tip copy. Line breaks are kept.
 * @param {*}           [props.children]    Extra content under the description.
 * @param {Object|null} [props.media]       Resolved media (`resolveMedia()`).
 * @param {string}      [props.side]        `top`, `right`, `bottom`, or `left`.
 */
export function HelpTip({
	title,
	description,
	children,
	media = null,
	side = 'bottom',
}) {
	const [anchor, setAnchor] = useState(null);
	const [open, setOpen] = useState(false);
	const [pinned, setPinned] = useState(false);
	const [videoOpen, setVideoOpen] = useState(false);
	const closeTimer = useRef(0);
	const refocusing = useRef(false);
	const id = useInstanceId(HelpTip, HOST_CLASS);

	const cancelClose = () => window.clearTimeout(closeTimer.current);

	const close = useCallback(() => {
		window.clearTimeout(closeTimer.current);
		setOpen(false);
		setPinned(false);
	}, []);

	useEffect(() => () => window.clearTimeout(closeTimer.current), []);

	useEffect(() => {
		if (anchor) {
			injectIconStyle(anchor.ownerDocument);
		}
	}, [anchor]);

	const show = () => {
		cancelClose();
		setOpen(true);
	};

	const onIconFocus = () => {
		if (!refocusing.current) {
			show();
		}
	};

	const closeSoon = () => {
		if (pinned || videoOpen) {
			return;
		}
		cancelClose();
		closeTimer.current = window.setTimeout(close, CLOSE_DELAY_MS);
	};

	const closeAndFocus = () => {
		close();
		if (anchor) {
			refocusing.current = true;
			anchor.focus();
			refocusing.current = false;
		}
	};

	const onIconKeyDown = (event) => {
		if (event.key === 'Escape' && open) {
			event.stopPropagation();
			close();
		}
	};

	const onIconClick = (event) => {
		// The icon can be a child of the target, so keep the click from activating it.
		event.preventDefault();
		event.stopPropagation();
		if (pinned) {
			close();
			return;
		}
		cancelClose();
		setOpen(true);
		setPinned(true);
	};

	const titleId = `${id}-title`;
	// Without a poster there is nothing tabbable, so focus the tooltip itself.
	let pinnedFocus = false;
	if (pinned) {
		pinnedFocus = media ? 'firstElement' : true;
	}

	return (
		<span className={HOST_CLASS}>
			<button
				ref={setAnchor}
				type="button"
				className={`${HOST_CLASS}__icon`}
				aria-label={sprintf(
					/* translators: %s: help tip title */
					__('Help: %s', 'prc-shared'),
					title
				)}
				aria-expanded={open}
				aria-controls={open ? id : undefined}
				onMouseEnter={show}
				onMouseLeave={closeSoon}
				onFocus={onIconFocus}
				onBlur={closeSoon}
				onClick={onIconClick}
				onKeyDown={onIconKeyDown}
			>
				<InfoIcon />
			</button>
			{open && !videoOpen && anchor ? (
				<Popover
					key={pinned ? 'pinned' : 'peek'}
					anchor={anchor}
					className={`${HOST_CLASS}__popover`}
					placement={resolvePlacement(side)}
					offset={8}
					focusOnMount={pinnedFocus}
					onClose={closeAndFocus}
					onFocusOutside={close}
				>
					{/* Mouse handlers keep the tooltip open while the pointer moves into it. */}
					{/* eslint-disable-next-line jsx-a11y/no-static-element-interactions */}
					<div
						id={id}
						role="group"
						aria-labelledby={titleId}
						className={`${HOST_CLASS}__content`}
						onMouseEnter={show}
						onMouseLeave={closeSoon}
						onFocus={show}
					>
						<p id={titleId} className={`${HOST_CLASS}__title`}>
							{title}
						</p>
						{description ? (
							<p className={`${HOST_CLASS}__description`}>
								{description}
							</p>
						) : null}
						{children}
						{media ? (
							<MediaPoster
								media={media}
								title={title}
								onOpen={() => setVideoOpen(true)}
							/>
						) : null}
					</div>
				</Popover>
			) : null}
			{videoOpen ? (
				<VideoModal
					title={title}
					media={media}
					onClose={() => {
						setVideoOpen(false);
						closeAndFocus();
					}}
				/>
			) : null}
		</span>
	);
}

/**
 * Put a `HelpTip` next to each tip's target, in wp-admin or in the editor
 * canvas iframe. The tip's `anchor` (a `TrainingAnchor` id) resolves first;
 * its `selector` is the fallback. Use it for controls your script does not
 * render. MutationObservers attach the tip again after React re-renders the
 * target.
 *
 * @param {Object[]} tips Tips: `{ id, anchor, selector, placement, title, description, media, side }`.
 *                        `placement` is `after` (default), `before`, `start`, or `end`.
 * @return {Function} Stop observing and remove every tip.
 */
export function mountHelpTips(tips) {
	const items = (Array.isArray(tips) ? tips : []).filter(
		(tip) => tip?.id && stepTarget(tip) && tip?.title
	);
	if (items.length === 0 || window !== window.top) {
		return () => {};
	}

	const attached = new Map();
	const observers = new Map();
	let frame = 0;
	let unsubscribeAnchors = null;

	const detach = (key) => {
		const entry = attached.get(key);
		if (!entry) {
			return;
		}
		attached.delete(key);
		entry.root.unmount();
		entry.host.remove();
	};

	const attach = (tip, target, matchedAnchor) => {
		const doc = target.ownerDocument;
		injectIconStyle(doc);
		const host = doc.createElement('span');
		host.className = `${HOST_CLASS}__host`;
		host.dataset.prcHelpTip = tip.id;
		target.insertAdjacentElement(
			INSERT_POSITION[tip.placement] || INSERT_POSITION.after,
			host
		);
		const root = createRoot(host);
		root.render(
			<HelpTip
				title={tip.title}
				description={tip.description}
				media={tip.media}
				side={tip.side}
			/>
		);
		attached.set(tip.id, { target, host, root, matchedAnchor });
	};

	const schedule = () => {
		if (frame) {
			return;
		}
		frame = window.requestAnimationFrame(() => {
			frame = 0;
			sync();
		});
	};

	const observe = (doc) => {
		if (observers.has(doc)) {
			return;
		}
		const observer = new window.MutationObserver(schedule);
		observer.observe(doc.body, { childList: true, subtree: true });
		observers.set(doc, observer);
	};

	const onCanvasLoad = (event) => {
		if (event.target?.matches?.(EDITOR_CANVAS)) {
			schedule();
		}
	};

	function sync() {
		const docs = [document, ...canvasDocuments()];
		docs.forEach(observe);
		for (const [doc, observer] of observers) {
			if (!docs.includes(doc)) {
				observer.disconnect();
				observers.delete(doc);
			}
		}

		for (const tip of items) {
			const entry = attached.get(tip.id);
			if (entry?.target.isConnected && entry.host.isConnected) {
				if (!tip.anchor || entry.matchedAnchor) {
					continue;
				}
				const anchored = findAnchor(docs, tip.anchor);
				if (!anchored) {
					continue;
				}
				if (anchored === entry.target) {
					entry.matchedAnchor = true;
					continue;
				}
				detach(tip.id);
				attach(tip, anchored, true);
				continue;
			}
			detach(tip.id);
			const anchored = tip.anchor ? findAnchor(docs, tip.anchor) : null;
			const target =
				anchored ??
				(tip.selector ? findTarget(docs, tip.selector) : null);
			if (target) {
				attach(tip, target, Boolean(anchored));
			}
		}
	}

	const start = () => {
		// iframe load events do not bubble, so listen in the capture phase.
		document.addEventListener('load', onCanvasLoad, true);
		if (items.some((tip) => tip.anchor)) {
			unsubscribeAnchors = subscribeAnchors(schedule);
		}
		sync();
	};
	if (document.body) {
		start();
	} else {
		document.addEventListener('DOMContentLoaded', start, { once: true });
	}

	return () => {
		window.cancelAnimationFrame(frame);
		document.removeEventListener('DOMContentLoaded', start);
		document.removeEventListener('load', onCanvasLoad, true);
		unsubscribeAnchors?.();
		observers.forEach((observer) => observer.disconnect());
		observers.clear();
		[...attached.keys()].forEach(detach);
	};
}
