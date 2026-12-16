/**
 * WordPress Dependencies
 */
import { useCommand } from '@wordpress/commands';
import { createRoot } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import { info } from '@wordpress/icons';

/**
 * Internal Dependencies
 */
import { getSessionStore } from './session-store';

function RestartCommand({ store }) {
	const { id, title } = store.module;
	useCommand({
		name: `prc-training/restart/${id}`,
		label: sprintf(
			/* translators: %s: training module title */
			__('Restart training: %s', 'prc-shared'),
			title
		),
		icon: info,
		callback: ({ close }) => {
			store.actions.restart();
			close();
		},
	});
	return null;
}

/**
 * Mount a module's training UI on this page.
 *
 * It asks for the page at once, so the welcome modal and announcement cards
 * wait for the training. It also adds a "Restart training" command to the
 * command palette.
 *
 * @param {string} moduleId Module id, as registered in PHP.
 * @param {*}      element  React element to render, usually a `TrainingTour`.
 * @return {Function} Unmount. A no-op when PHP attached no session for the module.
 */
export function mountTraining(moduleId, element) {
	if (typeof window === 'undefined' || window !== window.top) {
		return () => {};
	}
	const store = getSessionStore(moduleId);
	if (!store) {
		return () => {};
	}
	const releaseClaim = store.claim();

	let root = null;
	let node = null;
	const mount = () => {
		node = document.createElement('div');
		node.className = 'prc-training-root';
		node.dataset.prcTrainingModule = moduleId;
		document.body.appendChild(node);
		root = createRoot(node);
		root.render(
			<>
				<RestartCommand store={store} />
				{element}
			</>
		);
	};

	if (document.body) {
		mount();
	} else {
		document.addEventListener('DOMContentLoaded', mount, { once: true });
	}

	let unmounted = false;
	return () => {
		if (unmounted) {
			return;
		}
		unmounted = true;
		document.removeEventListener('DOMContentLoaded', mount);
		root?.unmount();
		node?.remove();
		releaseClaim();
	};
}
