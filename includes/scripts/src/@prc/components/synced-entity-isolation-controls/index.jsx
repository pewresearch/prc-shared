/**
 * WordPress Dependencies
 */
import { useMemo } from '@wordpress/element';
import { InspectorControls, BlockControls } from '@wordpress/block-editor';
import {
	Button,
	TextControl,
	TextareaControl,
	PanelBody,
	PanelRow,
	ToolbarGroup,
	ToolbarButton,
} from '@wordpress/components';
import { edit, seen } from '@wordpress/icons';
import { addQueryArgs } from '@wordpress/url';

export default function SyncedEntityIsolationControls({
	attributes,
	panelTitle,
	entityTitle = '',
	entityTitleLabel,
	entityAltText = '',
	entityAltTextLabel,
	editLink: editLinkProp,
	previewLink = '',
	labels,
	extraToolbarItems = null,
	extraInspectorContent = null,
	extraInspectorActions = null,
}) {
	const { ref } = attributes;

	const editLink = useMemo(() => {
		if (editLinkProp) {
			return editLinkProp;
		}
		if (!ref) {
			return '';
		}
		return addQueryArgs('post.php', { post: ref, action: 'edit' });
	}, [editLinkProp, ref]);

	const openEdit = () => window.open(editLink, '_blank');
	const openPreview = () => window.open(previewLink, '_blank');
	const showPreview = !!labels.preview;

	return (
		<>
			{ref && (
				<BlockControls>
					<ToolbarGroup>
						{showPreview && (
							<ToolbarButton
								icon={seen}
								label={labels.preview}
								onClick={openPreview}
								disabled={!previewLink}
							/>
						)}
						<ToolbarButton
							icon={edit}
							label={labels.edit}
							onClick={openEdit}
							disabled={!editLink}
						/>
					</ToolbarGroup>
					{extraToolbarItems}
				</BlockControls>
			)}
			<InspectorControls>
				<PanelBody title={panelTitle}>
					{extraInspectorContent}
					<TextControl
						__next40pxDefaultSize
						__nextHasNoMarginBottom={!entityAltTextLabel}
						label={entityTitleLabel}
						value={entityTitle}
						onChange={() => {}}
						disabled
					/>
					{entityAltTextLabel && (
						<TextareaControl
							__nextHasNoMarginBottom
							label={entityAltTextLabel}
							value={entityAltText}
							onChange={() => {}}
							disabled
						/>
					)}
					{showPreview && (
						<PanelRow>
							<Button
								__next40pxDefaultSize
								variant="secondary"
								onClick={openPreview}
								disabled={!previewLink}
							>
								{labels.preview}
							</Button>
						</PanelRow>
					)}
					<PanelRow>
						<Button
							__next40pxDefaultSize
							variant="secondary"
							onClick={openEdit}
							disabled={!editLink}
						>
							{labels.edit}
						</Button>
					</PanelRow>
					{extraInspectorActions}
				</PanelBody>
			</InspectorControls>
		</>
	);
}
