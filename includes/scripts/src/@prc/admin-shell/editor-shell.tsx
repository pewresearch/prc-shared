/**
 * Adapted from WordPress for Designers, src/shell/shell.js
 * (https://github.com/draganescu/wordpress-for-designers, commit b7b3df8).
 * Copyright Andrei Draganescu. GPL-2.0-or-later.
 */
import clsx from 'clsx';
import type { ReactNode } from 'react';

import { useRef } from '@wordpress/element';
import { __ } from '@wordpress/i18n';
import { Drawer, useEnableWpCompatOverlaySlot } from '@wordpress/ui';

import { useDrawerLayout, type PanelSide } from './use-panel-prefs';

function PanelDrawer({
	side,
	label,
	open,
	onDismiss,
	children,
}: {
	side: PanelSide;
	label: string;
	open: boolean;
	onDismiss?: (side: PanelSide) => void;
	children: ReactNode;
}) {
	const popupRef = useRef<HTMLDivElement>(null);
	return (
		<Drawer.Root
			open={open}
			onOpenChange={(next) => {
				if (!next) {
					onDismiss?.(side);
				}
			}}
			swipeDirection={side}
		>
			<Drawer.Popup
				ref={popupRef}
				// Focus the drawer, not its first field: on a phone a focused
				// field opens the keyboard over the panel.
				initialFocus={popupRef}
				className={`prc-admin-shell-drawer is-${side}`}
				data-prc-admin-shell-region={side}
			>
				<Drawer.Header className="prc-admin-shell-drawer__header">
					<Drawer.Title className="prc-admin-shell-drawer__title">
						{label}
					</Drawer.Title>
					<Drawer.CloseIconButton label={__('Close', 'prc-shared')} />
				</Drawer.Header>
				<div className="prc-admin-shell-drawer__body">{children}</div>
			</Drawer.Popup>
		</Drawer.Root>
	);
}

export type EditorShellProps = {
	header: ReactNode;
	left?: ReactNode;
	right?: ReactNode;
	children: ReactNode;
	leftOpen: boolean;
	rightOpen: boolean;
	/** Called when a drawer closes itself below 960px. */
	onDismiss?: (side: PanelSide) => void;
	/** The drawer's visible title and accessible name. */
	leftLabel?: string;
	rightLabel?: string;
	mainLabel: string;
	className?: string;
};

export function EditorShell({
	header,
	left,
	right,
	children,
	leftOpen,
	rightOpen,
	onDismiss,
	leftLabel = __('Left panel', 'prc-shared'),
	rightLabel = __('Right panel', 'prc-shared'),
	mainLabel,
	className,
}: EditorShellProps) {
	useEnableWpCompatOverlaySlot();
	const isDrawer = useDrawerLayout();
	const showLeft = !!left && leftOpen && !isDrawer;
	const showRight = !!right && rightOpen && !isDrawer;

	return (
		<div
			className={clsx(
				'prc-admin-shell',
				!showLeft && 'has-no-left',
				!showRight && 'has-no-right',
				className
			)}
		>
			{header}
			<main className="prc-admin-shell-body" aria-label={mainLabel}>
				{showLeft && (
					<section
						className="prc-admin-shell-left"
						data-prc-admin-shell-region="left"
					>
						{left}
					</section>
				)}
				<div
					className="prc-admin-shell-main"
					data-prc-admin-shell-region="main"
				>
					{children}
				</div>
				{showRight && (
					<section
						className="prc-admin-shell-right"
						data-prc-admin-shell-region="right"
					>
						{right}
					</section>
				)}
			</main>
			{isDrawer && left && (
				<PanelDrawer
					side="left"
					label={leftLabel}
					open={leftOpen}
					onDismiss={onDismiss}
				>
					{left}
				</PanelDrawer>
			)}
			{isDrawer && right && (
				<PanelDrawer
					side="right"
					label={rightLabel}
					open={rightOpen}
					onDismiss={onDismiss}
				>
					{right}
				</PanelDrawer>
			)}
		</div>
	);
}
