/**
 * Adapted from WordPress for Designers, src/shell/primitives.js
 * (https://github.com/draganescu/wordpress-for-designers, commit b7b3df8).
 * Copyright Andrei Draganescu. GPL-2.0-or-later.
 */
import clsx from 'clsx';
import type { ComponentProps, ReactNode } from 'react';

import { Icon, Stack, Text } from '@wordpress/ui';

/** Tabs at the top of a panel, like the site editor's Page and Block tabs. */
export { Tabs as PanelTabs } from '@wordpress/ui';

/** The empty state from `@wordpress/ui`, re-exported so consumers need not bundle it. */
export { EmptyState } from '@wordpress/ui';

export function PanelHeader({
	title,
	variant = 'heading-md',
	children,
}: {
	title: ReactNode;
	variant?: ComponentProps<typeof Text>['variant'];
	children?: ReactNode;
}) {
	return (
		<Stack
			className="prc-admin-shell-panel-header"
			direction="row"
			align="center"
			justify="space-between"
			gap="sm"
		>
			<h2>
				<Text variant={variant}>{title}</Text>
			</h2>
			{children}
		</Stack>
	);
}

export function GroupHeading({
	children,
	suffix,
	action,
	id,
}: {
	children: ReactNode;
	suffix?: ReactNode;
	action?: ReactNode;
	id?: string;
}) {
	const suffixText = suffix !== undefined && (
		<Text
			variant="body-sm"
			className="prc-admin-shell-group-heading__suffix"
		>
			{suffix}
		</Text>
	);
	return (
		<Stack
			className="prc-admin-shell-group-heading"
			direction="row"
			align="center"
			justify="space-between"
			gap="sm"
		>
			<h3 id={id}>
				<Text variant="heading-sm">{children}</Text>
			</h3>
			{action ? (
				<Stack direction="row" align="center" gap="lg">
					{action}
					{suffixText}
				</Stack>
			) : (
				suffixText
			)}
		</Stack>
	);
}

export function RowGroup({
	className,
	...props
}: ComponentProps<typeof Stack>) {
	return (
		<Stack
			className={clsx('prc-admin-shell-rows', className)}
			direction="column"
			role="list"
			{...props}
		/>
	);
}

type RowOwnProps = {
	/**
	 * A control beside a clickable row, such as Open. It is a sibling of the
	 * row's button, so the row never holds one interactive control inside
	 * another. Ignored on a row without `onClick`.
	 */
	action?: ReactNode;
	icon?: ComponentProps<typeof Icon>['icon'];
	name: ReactNode;
	secondLine?: ReactNode;
	suffix?: ReactNode;
	isSelected?: boolean;
};

export type RowProps = RowOwnProps &
	(
		| (Omit<ComponentProps<'button'>, 'children' | 'type' | 'onClick'> & {
				onClick: NonNullable<ComponentProps<'button'>['onClick']>;
		  })
		| (Omit<ComponentProps<'div'>, 'children' | 'onClick'> & {
				onClick?: undefined;
		  })
	);

// A list row. With `onClick` it is a native button inside a list item, so it
// takes focus and answers Enter and Space. Without `onClick` it is a plain
// list item. Other props, such as `draggable` and the drag handlers, go to the
// interactive element.
export function Row({
	action,
	icon,
	name,
	secondLine,
	suffix,
	isSelected = false,
	className,
	onClick,
	...props
}: RowProps) {
	const classes = clsx(
		'prc-admin-shell-row',
		isSelected && 'is-selected',
		className
	);
	const content = (
		<Stack direction="row" align="center" gap="md">
			{icon && (
				<span className="prc-admin-shell-row__icon">
					<Icon icon={icon} />
				</span>
			)}
			<Stack direction="column" className="prc-admin-shell-row__text">
				<Text variant="body-md" className="prc-admin-shell-row__name">
					{name}
				</Text>
				{secondLine && (
					<Text
						variant="body-sm"
						className="prc-admin-shell-row__second-line"
					>
						{secondLine}
					</Text>
				)}
			</Stack>
			{suffix !== undefined && (
				<Text variant="body-md" className="prc-admin-shell-row__suffix">
					{suffix}
				</Text>
			)}
		</Stack>
	);

	if (onClick) {
		return (
			<div role="listitem" className="prc-admin-shell-row-item">
				<button
					type="button"
					className={classes}
					aria-current={isSelected ? 'true' : undefined}
					onClick={onClick}
					{...(props as Omit<ComponentProps<'button'>, 'onClick'>)}
				>
					{content}
				</button>
				{action && (
					<div className="prc-admin-shell-row-item__action">
						{action}
					</div>
				)}
			</div>
		);
	}

	return (
		<div
			className={classes}
			role="listitem"
			aria-current={isSelected ? 'true' : undefined}
			{...(props as ComponentProps<'div'>)}
		>
			{content}
		</div>
	);
}

// A hint line at the foot of a panel, such as a keyboard shortcut tip.
export function PanelFooter({ className, ...props }: ComponentProps<'div'>) {
	return (
		<div
			className={clsx('prc-admin-shell-panel-footer', className)}
			{...props}
		/>
	);
}
