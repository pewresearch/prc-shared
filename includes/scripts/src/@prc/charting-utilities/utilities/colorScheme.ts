/**
 * The color scheme a page renders in.
 *
 * The dark-mode-toggle block records a visitor override as
 * `<html data-color-scheme="light|dark">`. `prefers-color-scheme` only ever
 * reports the OS, so read the attribute first and fall back to the OS.
 */
export type ColorScheme = 'light' | 'dark';

const DARK_QUERY = '(prefers-color-scheme: dark)';

function darkQuery(root: HTMLElement): MediaQueryList | undefined {
	return root.ownerDocument.defaultView?.matchMedia?.(DARK_QUERY);
}

export function getColorScheme(
	root: HTMLElement = document.documentElement
): ColorScheme {
	const forced = root.dataset.colorScheme;
	if (forced === 'light' || forced === 'dark') {
		return forced;
	}
	return darkQuery(root)?.matches ? 'dark' : 'light';
}

/**
 * Call `onChange` whenever the effective scheme changes, from either the OS or
 * the toggle. Returns the unsubscribe function.
 *
 * @param onChange Receives the new scheme.
 * @param root     Element that carries `data-color-scheme`.
 */
export function subscribeToColorScheme(
	onChange: (scheme: ColorScheme) => void,
	root: HTMLElement = document.documentElement
): () => void {
	let current = getColorScheme(root);
	const update = () => {
		const next = getColorScheme(root);
		if (next !== current) {
			current = next;
			onChange(next);
		}
	};

	const media = darkQuery(root);
	media?.addEventListener?.('change', update);

	const view = root.ownerDocument.defaultView;
	const observer = view?.MutationObserver
		? new view.MutationObserver(update)
		: null;
	observer?.observe(root, {
		attributes: true,
		attributeFilter: ['data-color-scheme'],
	});

	return () => {
		media?.removeEventListener?.('change', update);
		observer?.disconnect();
	};
}
