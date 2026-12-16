/**
 * The current wp-admin screen. The PHP session payload is the source of truth.
 * Without it, read the screen from the page.
 *
 * @param {Object} [bootScreen] Screen from `PRC\Primitives\Training\Screen::current()`.
 * @return {{kind: string, postType?: string, pageSlug?: string}} Screen.
 */
export function detectScreen(bootScreen) {
	if (bootScreen?.kind) {
		return bootScreen;
	}

	const params = new URLSearchParams(window.location.search);
	const pageNow = window.pagenow || '';
	const isEditor =
		pageNow === 'post' ||
		pageNow === 'post-new' ||
		document.body?.classList?.contains('post-php') ||
		document.body?.classList?.contains('post-new-php');

	if (isEditor) {
		const postType = window.typenow || params.get('post_type') || 'post';
		return {
			kind: 'postTypeEditor',
			postType,
		};
	}

	const pageSlug = params.get('page');
	if (pageSlug) {
		return {
			kind: 'pageSlug',
			pageSlug,
		};
	}

	const isDashboard =
		pageNow === 'dashboard' ||
		document.body?.classList?.contains('index-php');
	if (isDashboard) {
		return {
			kind: 'dashboard',
		};
	}

	return {
		kind: 'admin',
	};
}

export function screenMatches(match, current) {
	if (!match || !current) {
		return false;
	}
	if (match.kind === 'anyAdmin') {
		return true;
	}
	if (match.kind !== current.kind) {
		return false;
	}
	if (match.kind === 'pageSlug') {
		return match.pageSlug === current.pageSlug;
	}
	if (match.kind === 'postTypeEditor') {
		return match.postType === current.postType;
	}
	if (match.kind === 'dashboard') {
		return true;
	}
	return false;
}

export function anyScreenMatches(matches, current) {
	if (!Array.isArray(matches)) {
		return false;
	}
	return matches.some((match) => screenMatches(match, current));
}

/**
 * A step without `screens` shows on every screen of its module.
 *
 * @param {Object} step    Step.
 * @param {Object} current Current screen.
 * @return {boolean} True when the step shows on this screen.
 */
export function stepVisibleOn(step, current) {
	if (!Array.isArray(step?.screens) || step.screens.length === 0) {
		return true;
	}
	return anyScreenMatches(step.screens, current);
}

/**
 * Steps that show on this screen, each with its index in the full list.
 *
 * @param {Object[]} steps   All steps of a module.
 * @param {Object}   current Current screen.
 * @return {{step: Object, index: number}[]} Visible steps.
 */
export function visibleSteps(steps, current) {
	if (!Array.isArray(steps)) {
		return [];
	}
	return steps
		.map((step, index) => ({ step, index }))
		.filter(({ step }) => stepVisibleOn(step, current));
}
