type GroupColorRow = Record<string, unknown>;

export interface GetGroupColorDomainOptions {
	groupOrder?: Array<string | number> | null;
	/** @deprecated Ignored: legend order does not affect palette slot assignment. */
	legendCategories?: string[] | null;
}

function collectFirstSeenGroupValues(
	data: GroupColorRow[] | null | undefined,
	groupKey: string
): string[] {
	const seen = new Set<string>();
	const values: string[] = [];
	if (!Array.isArray(data)) {
		return values;
	}
	for (const row of data) {
		const raw = row?.[groupKey];
		if (raw === null || raw === undefined || raw === '') {
			continue;
		}
		const value = String(raw);
		if (!seen.has(value)) {
			seen.add(value);
			values.push(value);
		}
	}
	return values;
}

function applyGroupOrder(
	values: string[],
	groupOrder?: Array<string | number> | null
): string[] {
	if (!Array.isArray(groupOrder) || groupOrder.length === 0) {
		return values;
	}
	const seen = new Set(values);
	const ordered = groupOrder.map(String).filter((key) => seen.has(key));
	const rest = values.filter((key) => !ordered.includes(key));
	return [...ordered, ...rest];
}

/**
 * Color-scale domain for point charts grouped by a column.
 *
 * Palette slots follow group order (explicit `groupOrder`, then first-seen
 * order) so legend reordering only changes the legend and never shifts fills.
 *
 * @param data     Chart rows.
 * @param groupKey Column that holds group names.
 * @param options  Optional group sorter order.
 * @return Group names in palette slot order.
 */
export function getGroupColorDomain(
	data: GroupColorRow[] | null | undefined,
	groupKey: string | null | undefined,
	options: GetGroupColorDomainOptions = {}
): string[] {
	if (!groupKey) {
		return [];
	}

	const firstSeen = collectFirstSeenGroupValues(data, groupKey);
	if (firstSeen.length === 0) {
		return [];
	}

	return applyGroupOrder(firstSeen, options.groupOrder);
}

/**
 * Legend display order for grouped point charts.
 *
 * Follows saved `legendCategories` when they match the group domain, while
 * leaving palette slot assignment to `getGroupColorDomain`.
 *
 * @param groupDomain      Group names in palette slot order.
 * @param legendCategories Saved legend category order.
 * @return Group names in legend display order.
 */
export function getGroupLegendDomain(
	groupDomain: string[],
	legendCategories?: string[] | null
): string[] {
	const persisted = Array.isArray(legendCategories)
		? legendCategories.map(String).filter(Boolean)
		: [];
	if (persisted.length === 0) {
		return groupDomain;
	}
	const known = new Set(groupDomain);
	const ordered: string[] = [];
	const seen = new Set<string>();
	for (const key of persisted) {
		if (known.has(key) && !seen.has(key)) {
			seen.add(key);
			ordered.push(key);
		}
	}
	if (ordered.length === 0) {
		return groupDomain;
	}
	const rest = groupDomain.filter((key) => !seen.has(key));
	return [...ordered, ...rest];
}
