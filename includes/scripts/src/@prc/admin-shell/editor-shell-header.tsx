/**
 * Adapted from WordPress for Designers, src/shell/header.js
 * (https://github.com/draganescu/wordpress-for-designers, commit b7b3df8).
 * Copyright Andrei Draganescu. GPL-2.0-or-later.
 */
import type { ReactNode } from 'react';

import { wordpress } from '@wordpress/icons';
import { ButtonLink, Icon, Text, Tooltip } from '@wordpress/ui';

type Click = Pick<
	MouseEvent,
	| 'button'
	| 'metaKey'
	| 'ctrlKey'
	| 'shiftKey'
	| 'altKey'
	| 'defaultPrevented'
> & {
	currentTarget: Pick<HTMLAnchorElement, 'target'>;
};

/**
 * Whether a link click should stay in the app. A modified click, a middle
 * click or a link that opens a new tab keeps the browser's own behavior.
 *
 * @param event The click event.
 */
export function isPlainClick(event: Click): boolean {
	const { target } = event.currentTarget;
	return (
		event.button === 0 &&
		!event.metaKey &&
		!event.ctrlKey &&
		!event.shiftKey &&
		!event.altKey &&
		!event.defaultPrevented &&
		(!target || target === '_self')
	);
}

export type BackLink = {
	label: string;
	href: string;
	onNavigate?: () => void;
};

function BackLinkTile({ label, href, onNavigate }: BackLink) {
	return (
		<Tooltip.Root>
			<Tooltip.Trigger
				render={
					<ButtonLink
						className="prc-admin-shell-header__back"
						href={href}
						variant="unstyled"
						aria-label={label}
						onClick={(event) => {
							if (onNavigate && isPlainClick(event)) {
								event.preventDefault();
								onNavigate();
							}
						}}
					/>
				}
			>
				<Icon icon={wordpress} size={32} />
			</Tooltip.Trigger>
			<Tooltip.Popup>{label}</Tooltip.Popup>
		</Tooltip.Root>
	);
}

export type EditorShellHeaderProps = {
	backLink: BackLink;
	start?: ReactNode;
	title?: ReactNode;
	end?: ReactNode;
};

export function EditorShellHeader({
	backLink,
	start,
	title,
	end,
}: EditorShellHeaderProps) {
	return (
		<header
			className="prc-admin-shell-header"
			data-prc-admin-shell-region="header"
		>
			<div className="prc-admin-shell-header__start">
				<BackLinkTile {...backLink} />
				{start && (
					<div className="prc-admin-shell-header__tools">{start}</div>
				)}
			</div>
			<div className="prc-admin-shell-header__center">{title}</div>
			<div className="prc-admin-shell-header__end">{end}</div>
		</header>
	);
}

export function DocumentTitle({
	title,
	badge,
}: {
	title: string;
	badge?: ReactNode;
}) {
	return (
		<div className="prc-admin-shell-document">
			<h1 className="prc-admin-shell-document__name">
				<Text variant="body-md">{title}</Text>
			</h1>
			{badge}
		</div>
	);
}
