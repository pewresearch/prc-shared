/**
 * Building blocks for in-app training: a session hook, a spotlight tour
 * runner, and the visual parts. A plugin registers its module with
 * prc-wp-admin-training in PHP, then renders its own training with these.
 */
import './style.scss';

export {
	ATTENTION_PRIORITY,
	attentionHolder,
	requestAttention,
} from './attention';
export { resolveBackClickTarget, resolveNextClickTarget } from './advance';
export {
	ANCHOR_ATTRIBUTE,
	anchorSelector,
	findAnchor,
	registerAnchor,
} from './anchors';
export { canvasBox, targetBox } from './canvas-target';
export {
	EDITOR_CANVAS,
	canvasDocuments,
	findTarget,
	queryAdminOrCanvas,
	stepTarget,
} from './editor-canvas';
export { HelpTip, mountHelpTips } from './help-tip';
export { MediaPoster, VideoModal, resolveMedia } from './media';
export { mountTraining } from './mount-training';
export { PausedPill } from './paused-pill';
export {
	closeUnrelatedExpandedToggles,
	closeViewConfigIfOpen,
} from './popovers';
export {
	anyScreenMatches,
	detectScreen,
	screenMatches,
	stepVisibleOn,
	visibleSteps,
} from './screen';
export { STATUS } from './session-state';
export { MODULE_COMPLETED, readSession } from './session-store';
export { Spotlight } from './spotlight';
export { TrainingAnchor, useTrainingAnchor } from './training-anchor';
export { TrainingPopover } from './training-popover';
export { TrainingTour } from './training-tour';
export {
	usePopoverAnchor,
	useStepTarget,
	useTargetBox,
} from './use-step-target';
export { useTrainingSession } from './use-training-session';
