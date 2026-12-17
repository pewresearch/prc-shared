/**
 * WordPress Dependencies
 */
import { useCallback, useEffect, useMemo, useRef } from '@wordpress/element';

/**
 * Internal Dependencies
 */
import { resolveBackClickTarget, resolveNextClickTarget } from './advance';
import { queryAdminOrCanvas } from './editor-canvas';
import { resolveMedia } from './media';
import { PausedPill } from './paused-pill';
import { closeUnrelatedExpandedToggles } from './popovers';
import { resumeStep } from './resume';
import { detectScreen, visibleSteps } from './screen';
import { STATUS } from './session-state';
import { Spotlight } from './spotlight';
import { TrainingPopover } from './training-popover';
import {
	TARGET,
	usePopoverAnchor,
	useStepTarget,
	useTargetBox,
} from './use-step-target';
import { useTrainingSession } from './use-training-session';

const ACTIVE_CLASS = 'prc-training-active';

function inViewport(element) {
	const view = element.ownerDocument.defaultView;
	const box = element.getBoundingClientRect();
	return (
		box.top >= 0 &&
		box.left >= 0 &&
		box.bottom <= view.innerHeight &&
		box.right <= view.innerWidth
	);
}

function canStart(session) {
	return (
		Boolean(session) &&
		(session.status === STATUS.PAUSED ||
			(session.status === STATUS.IDLE && session.autoRun))
	);
}

function useBeginStep(live, status, autoRun) {
	const beginToken = useRef(0);
	const beginAbort = useRef(null);

	const cancelBegin = useCallback(() => {
		beginToken.current += 1;
		beginAbort.current?.abort();
		beginAbort.current = null;
	}, []);

	const begin = useCallback(
		(from) => {
			if (!live.current.session) {
				return;
			}
			cancelBegin();
			const current = live.current;
			const token = beginToken.current;
			let local = current.visible.findIndex(
				(entry) => entry.index >= from
			);
			if (local < 0 && !current.session.module.autoStart) {
				local = current.visible.length > 0 ? 0 : -1;
			}
			if (local < 0) {
				current.session.release();
				return;
			}
			if (from <= 0) {
				current.session.start(current.visible[local].index);
				return;
			}
			const controller = new window.AbortController();
			beginAbort.current = controller;
			// A reload can reset page state that the stored step needs. Resume on
			// the nearest earlier step that can show.
			void resumeStep(current.visible, local, {
				query: queryAdminOrCanvas,
				signal: controller.signal,
			}).then((index) => {
				if (
					token !== beginToken.current ||
					index < 0 ||
					!live.current.visible[index] ||
					!canStart(live.current.session)
				) {
					return;
				}
				live.current.session.start(live.current.visible[index].index);
			});
		},
		[live, cancelBegin]
	);

	useEffect(() => cancelBegin, [status, autoRun, cancelBegin]);

	return { begin, cancelBegin };
}

/**
 * Mark the page while a step runs, so CSS can react.
 *
 * @param {boolean} active Whether a step runs.
 */
function useActiveClass(active) {
	useEffect(() => {
		if (!active) {
			return undefined;
		}
		document.body.classList.add(ACTIVE_CLASS);
		return () => document.body.classList.remove(ACTIVE_CLASS);
	}, [active]);
}

/**
 * Run a training module's steps as a spotlight tour.
 *
 * The runner waits for each step's target, skips a step whose target does
 * not show within `waitMs`, saves progress on every step change, and resumes
 * on the stored step after a reload. Steps for another screen (`screens`) wait
 * for that screen.
 *
 * Step fields: `title`, `description`, `anchor` (a `TrainingAnchor` id),
 * `selector` (fallback when the anchor does not resolve; leave both out for a
 * centered card), `waitMs`, `advanceOnClick`, `clickOnNext`, `clickOnBack`
 * (a selector or `{ anchor, selector }`), `advanceWhenGone`,
 * `disableActiveInteraction`, `side`, `screens`, `media`.
 *
 * Pass the same `steps` array on every render.
 *
 * @param {Object}   props
 * @param {string}   props.moduleId        Module id, as registered in PHP.
 * @param {Object[]} props.steps           Steps, in order.
 * @param {Function} [props.renderStep]    `( context ) => element`. Replaces the default
 *                                         card for a step. Return undefined to keep the default.
 * @param {boolean}  [props.showBack]      Show the Back button. Default true.
 * @param {boolean}  [props.allowPause]    Show the Pause button, and pause on Escape.
 *                                         Default true. When false, Escape skips the training.
 * @param {string}   [props.pillPlacement] Where the paused pill sits. See PausedPill.
 */
export function TrainingTour({
	moduleId,
	steps,
	renderStep,
	showBack = true,
	allowPause = true,
	pillPlacement,
}) {
	const session = useTrainingSession(moduleId);
	const status = session?.status ?? STATUS.IDLE;
	const stepIndex = session?.stepIndex ?? 0;
	const autoRun = Boolean(session?.autoRun);
	const bootScreen = session?.module.screen;

	const screen = useMemo(() => detectScreen(bootScreen), [bootScreen]);
	const visible = useMemo(() => visibleSteps(steps, screen), [steps, screen]);
	const position = visible.findIndex((item) => item.index === stepIndex);
	const running = status === STATUS.RUNNING;
	const item = running && position >= 0 ? visible[position] : null;
	const step = item?.step ?? null;

	const target = useStepTarget(step, stepIndex);
	const element = target.element;
	const box = useTargetBox(element);
	const anchor = usePopoverAnchor(element);

	const direction = useRef(1);
	const advanceLock = useRef(false);
	const clickedThisTurn = useRef(new Set());
	// Handlers read the latest values without a new identity on every render.
	const live = useRef({});
	live.current = { session, visible, stepIndex, total: steps.length };
	const { begin, cancelBegin } = useBeginStep(live, status, autoRun);

	const move = useCallback((dir, { skipped = false } = {}) => {
		if (!live.current.session) {
			return;
		}
		const current = live.current;
		direction.current = dir;
		if (dir < 0) {
			const before = [...current.visible]
				.reverse()
				.find((entry) => entry.index < current.stepIndex);
			if (before) {
				current.session.goTo(before.index);
				return;
			}
			// Nothing earlier can show, so go forward again.
			direction.current = 1;
		}
		const after = current.visible.find(
			(entry) => entry.index > current.stepIndex
		);
		if (after) {
			current.session.goTo(after.index);
			return;
		}
		if (current.stepIndex < current.total - 1) {
			// The rest of the module is on another screen.
			current.session.suspend(current.stepIndex + 1);
			return;
		}
		if (skipped) {
			// The last step never showed, so the module is not done.
			current.session.dismiss();
			return;
		}
		current.session.complete();
	}, []);

	useEffect(() => {
		if (autoRun && status === STATUS.IDLE) {
			begin(stepIndex);
		}
		// `stepIndex` is the stored step at the time the page is granted.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [autoRun, status, begin]);

	// A running step that is not on this screen: move on in the same direction.
	useEffect(() => {
		if (running && position < 0) {
			move(direction.current);
		}
	}, [running, position, stepIndex, move]);

	useEffect(() => {
		if (running && target.status === TARGET.MISSING) {
			move(direction.current, { skipped: true });
		}
	}, [running, target.status, move]);

	useEffect(() => {
		advanceLock.current = false;
	}, [stepIndex, status]);

	useActiveClass(running);

	const found = running && target.status === TARGET.FOUND;

	useEffect(() => {
		if (!found) {
			return;
		}
		if (element && !inViewport(element)) {
			element.scrollIntoView({ block: 'center', inline: 'nearest' });
		}
		closeUnrelatedExpandedToggles(
			element,
			document,
			clickedThisTurn.current
		);
	}, [found, element, stepIndex]);

	const advanceOnce = useCallback(
		(clicked) => {
			if (advanceLock.current) {
				return;
			}
			advanceLock.current = true;
			clickedThisTurn.current.clear();
			if (clicked) {
				clickedThisTurn.current.add(clicked);
			}
			move(1);
		},
		[move]
	);

	const advanceOnClick = Boolean(step?.advanceOnClick);
	const advanceWhenGone = Boolean(step?.advanceWhenGone);

	useEffect(() => {
		if (!found || !element || !advanceOnClick) {
			return undefined;
		}
		const onClick = () => advanceOnce(element);
		element.addEventListener('click', onClick);
		return () => element.removeEventListener('click', onClick);
	}, [found, element, advanceOnClick, advanceOnce]);

	useEffect(() => {
		if (!found || !element || !advanceWhenGone) {
			return undefined;
		}
		const observer = new window.MutationObserver(() => {
			if (!element.isConnected) {
				observer.disconnect();
				advanceOnce(null);
			}
		});
		const root = element.ownerDocument.body;
		observer.observe(root, { childList: true, subtree: true });
		return () => observer.disconnect();
	}, [found, element, advanceWhenGone, advanceOnce]);

	if (!session) {
		return null;
	}

	if (status === STATUS.PAUSED) {
		return (
			<PausedPill
				title={session.module.title}
				onResume={() => begin(stepIndex)}
				onDismiss={() => {
					cancelBegin();
					session.dismiss();
				}}
				placement={pillPlacement}
			/>
		);
	}

	if (!item) {
		return null;
	}

	if (!found || (element && !box)) {
		// Keep the page dimmed between steps, but let the user reach it.
		return <Spotlight box={null} passThrough />;
	}

	const next = () => {
		if (advanceLock.current) {
			return;
		}
		advanceLock.current = true;
		clickedThisTurn.current.clear();
		const clickTarget = resolveNextClickTarget(
			step,
			element,
			queryAdminOrCanvas
		);
		if (clickTarget) {
			clickedThisTurn.current.add(clickTarget);
			clickTarget.click();
		}
		move(1);
	};

	const back = () => {
		clickedThisTurn.current.clear();
		resolveBackClickTarget(step, queryAdminOrCanvas)?.click();
		move(-1);
	};

	const context = {
		step,
		index: item.index,
		position: position + 1,
		total: visible.length,
		isFirst: position === 0,
		isLast: position === visible.length - 1,
		target: element,
		anchor,
		media: resolveMedia(session.module, step.media),
		module: session.module,
		next,
		back: showBack && position > 0 ? back : undefined,
		pause: allowPause ? session.pause : undefined,
		skip: session.dismiss,
	};

	const custom = renderStep?.(context);

	return (
		<>
			<Spotlight
				box={element ? box : null}
				blockTarget={Boolean(step.disableActiveInteraction)}
			/>
			{custom === undefined ? (
				<TrainingPopover
					key={item.index}
					anchor={element ? anchor : null}
					title={step.title}
					description={step.description}
					media={context.media}
					side={step.side}
					position={context.position}
					total={context.total}
					isLast={context.isLast}
					onNext={context.next}
					onBack={context.back}
					onPause={context.pause}
					onSkip={context.skip}
				/>
			) : (
				custom
			)}
		</>
	);
}
