/**
 * Adapted from WordPress for Designers, src/shell/header.js
 * (https://github.com/draganescu/wordpress-for-designers, commit b7b3df8).
 * Copyright Andrei Draganescu. GPL-2.0-or-later.
 */
import type { ComponentProps } from 'react';

import { forwardRef } from '@wordpress/element';
import { chevronDown } from '@wordpress/icons';
import { Button, Icon, IconButton, Menu, VisuallyHidden } from '@wordpress/ui';

export { Badge as HeaderBadge } from '@wordpress/ui';

const HEADER_CONTROL_CLASS = 'prc-admin-shell-header-control';

function withHeaderControlClass(className?: string) {
	return className
		? `${HEADER_CONTROL_CLASS} ${className}`
		: HEADER_CONTROL_CLASS;
}

export const HeaderButton = forwardRef<
	HTMLButtonElement,
	ComponentProps<typeof Button>
>(function HeaderButton({ className, ...props }, ref) {
	return (
		<Button
			ref={ref}
			variant="minimal"
			tone="neutral"
			size="compact"
			className={withHeaderControlClass(className)}
			{...props}
		/>
	);
});

export const HeaderIconButton = forwardRef<
	HTMLButtonElement,
	ComponentProps<typeof IconButton>
>(function HeaderIconButton({ className, ...props }, ref) {
	return (
		<IconButton
			ref={ref}
			variant="minimal"
			tone="neutral"
			size="compact"
			className={withHeaderControlClass(className)}
			{...props}
		/>
	);
});

export type HeaderMenuItem = {
	label: string;
	onClick: () => void;
	/** Set to show the item as a checkbox. */
	checked?: boolean;
	disabled?: boolean;
	/** Items with the same group sit together under this heading. */
	group?: string;
};

type MenuGroup = { label?: string; items: HeaderMenuItem[] };

// Consecutive items with the same `group` share a heading.
function groupItems(items: HeaderMenuItem[]): MenuGroup[] {
	const groups: MenuGroup[] = [];
	items.forEach((item) => {
		const last = groups[groups.length - 1];
		if (last && last.label === item.group) {
			last.items.push(item);
		} else {
			groups.push({ label: item.group, items: [item] });
		}
	});
	return groups;
}

export type HeaderMenuProps = {
	/** Accessible name of the trigger. */
	label: string;
	/** Shows an icon-only trigger. */
	icon?: ComponentProps<typeof IconButton>['icon'];
	/** Visible trigger text, such as "100%", read after the label. */
	value?: string;
	items: HeaderMenuItem[];
	/** A status line under the items. */
	footer?: string;
};

export function HeaderMenu({
	label,
	icon,
	value,
	items,
	footer,
}: HeaderMenuProps) {
	return (
		<Menu.Root>
			{icon ? (
				<Menu.Trigger
					render={<HeaderIconButton icon={icon} label={label} />}
				/>
			) : (
				<Menu.Trigger render={<HeaderButton />}>
					{value ? (
						<>
							<VisuallyHidden>{label}</VisuallyHidden>
							{value}
						</>
					) : (
						label
					)}
					<Icon icon={chevronDown} />
				</Menu.Trigger>
			)}
			<Menu.Popup>
				{groupItems(items).map((group, index) => (
					<Menu.Group key={group.label ?? `group-${index}`}>
						{index > 0 && <Menu.Separator />}
						{group.label && (
							<Menu.GroupLabel>{group.label}</Menu.GroupLabel>
						)}
						{group.items.map((item) =>
							item.checked === undefined ? (
								<Menu.Item
									key={item.label}
									disabled={item.disabled}
									onClick={item.onClick}
								>
									<Menu.ItemLabel>
										{item.label}
									</Menu.ItemLabel>
								</Menu.Item>
							) : (
								<Menu.CheckboxItem
									key={item.label}
									checked={item.checked}
									disabled={item.disabled}
									onCheckedChange={item.onClick}
								>
									<Menu.ItemLabel>
										{item.label}
									</Menu.ItemLabel>
								</Menu.CheckboxItem>
							)
						)}
					</Menu.Group>
				))}
				{footer && (
					<>
						<Menu.Separator />
						<Menu.Item disabled>
							<Menu.ItemLabel>{footer}</Menu.ItemLabel>
						</Menu.Item>
					</>
				)}
			</Menu.Popup>
		</Menu.Root>
	);
}
