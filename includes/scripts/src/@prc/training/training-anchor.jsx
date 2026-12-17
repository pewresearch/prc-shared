/**
 * WordPress Dependencies
 */
import { useMergeRefs } from '@wordpress/compose';
import { forwardRef, useCallback, useRef } from '@wordpress/element';

/**
 * Internal Dependencies
 */
import { ANCHOR_ATTRIBUTE, registerAnchor } from './anchors';

/**
 * Ref that registers its element as training anchor `id`. Steps and help
 * tips point at it with `anchor: id`.
 *
 * @param {string} id Anchor id, for example `prc-chart-builder/data-table`.
 * @return {Function} Ref callback.
 */
export function useTrainingAnchor(id) {
	const unregister = useRef(null);
	return useCallback(
		(element) => {
			unregister.current?.();
			unregister.current = element ? registerAnchor(id, element) : null;
		},
		[id]
	);
}

/**
 * Element that is training anchor `id`. Renders `as` (a `div` by default)
 * with the other props, so it can replace an existing element without a new
 * wrapper.
 *
 * @param {Object}                           props
 * @param {string}                           props.id   Anchor id.
 * @param {string|import('react').Component} [props.as] Element or component.
 * @param {import('react').Ref}              ref        Forwarded ref.
 * @return {import('react').ReactNode} The element.
 */
function TrainingAnchorElement({ id, as: Tag = 'div', ...props }, ref) {
	const anchorRef = useTrainingAnchor(id);
	const mergedRef = useMergeRefs([anchorRef, ref]);
	return <Tag {...props} {...{ [ANCHOR_ATTRIBUTE]: id }} ref={mergedRef} />;
}

export const TrainingAnchor = forwardRef(TrainingAnchorElement);
