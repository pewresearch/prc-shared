import type { ConnectorStyle } from '../types/dotPlot';

export type ArrowConnectorInput = {
	fromX: number;
	toX: number;
	y: number;
	headLength: number;
	headWidth: number;
	/** Gap kept between the start value and the shaft start (for example a node radius). */
	fromInset?: number;
	/** Gap kept between the end value and the arrow tip (for example a node radius). */
	toInset?: number;
	/** `open` (default) strokes two lines to the tip. `closed` fills a triangle. */
	headStyle?: 'open' | 'closed';
};

export type ArrowConnector = {
	/** `1` when the arrow points toward larger x, `-1` toward smaller x. */
	direction: 1 | -1;
	shaft: { x1: number; x2: number; y: number };
	/** Head vertices: tip first, then the two base corners. */
	head: [
		{ x: number; y: number },
		{ x: number; y: number },
		{ x: number; y: number },
	];
};

/**
 * Geometry for a horizontal arrow that runs from one value to another.
 * An open head is two strokes from the base corners to the tip, so the shaft
 * runs to the tip. A closed head is a filled triangle, so the shaft stops at
 * its base and a round line cap never pokes past the tip.
 * Returns `null` when the insets leave no room to draw.
 * @param root0
 * @param root0.fromX
 * @param root0.toX
 * @param root0.y
 * @param root0.headLength
 * @param root0.headWidth
 * @param root0.fromInset
 * @param root0.toInset
 * @param root0.headStyle
 */
export const computeArrowConnector = ({
	fromX,
	toX,
	y,
	headLength,
	headWidth,
	fromInset = 0,
	toInset = 0,
	headStyle = 'open',
}: ArrowConnectorInput): ArrowConnector | null => {
	const direction: 1 | -1 = toX >= fromX ? 1 : -1;
	const startX = fromX + direction * fromInset;
	const tipX = toX - direction * toInset;
	const length = (tipX - startX) * direction;
	if (!Number.isFinite(length) || length <= 0) {
		return null;
	}
	const headLen = Math.min(headLength, length);
	const baseX = tipX - direction * headLen;
	const halfWidth = headWidth / 2;
	return {
		direction,
		shaft: { x1: startX, x2: headStyle === 'closed' ? baseX : tipX, y },
		head: [
			{ x: tipX, y },
			{ x: baseX, y: y - halfWidth },
			{ x: baseX, y: y + halfWidth },
		],
	};
};

const toFiniteNumber = (value: unknown): number | null => {
	if (value === null || value === undefined || value === '') {
		return null;
	}
	const num = Number(value);
	return Number.isFinite(num) ? num : null;
};

/**
 * Start and end values for a row's arrow: the first series that has a value
 * to the last series that has a value, in series order. Direction comes from
 * series order, not from which value is larger. `fromCategory` names the
 * series the arrow starts at and `toCategory` the series it ends at.
 * @param row
 * @param categories
 */
export const resolveArrowEndpoints = (
	row: Record<string, unknown>,
	categories: string[]
): {
	from: number;
	to: number;
	fromCategory: string;
	toCategory: string;
} | null => {
	const present = categories
		.map((category) => ({ category, value: toFiniteNumber(row[category]) }))
		.filter(
			(entry): entry is { category: string; value: number } =>
				entry.value !== null
		);
	if (present.length < 2) {
		return null;
	}
	return {
		from: present[0].value,
		to: present[present.length - 1].value,
		fromCategory: present[0].category,
		toCategory: present[present.length - 1].category,
	};
};

/**
 * An arrow (`arrow` has an open head, `arrow-closed` a filled one) joins
 * exactly two series. Charts with more series draw a line.
 * @param style
 * @param seriesCount
 */
export const resolveConnectorStyle = (
	style: ConnectorStyle | undefined,
	seriesCount: number
): ConnectorStyle =>
	(style === 'arrow' || style === 'arrow-closed') && seriesCount <= 2
		? style
		: 'line';

/**
 * Whether the arrow stands in for a series' dot on this row. A row that
 * cannot draw an arrow (fewer than two values) keeps its dots. A row with
 * equal values draws one dot, the same way overlapping values do elsewhere.
 * @param row
 * @param categories
 * @param category
 * @param showStartNode
 */
export const arrowReplacesDot = (
	row: Record<string, unknown>,
	categories: string[],
	category: string,
	showStartNode: boolean
): boolean => {
	const endpoints = resolveArrowEndpoints(row, categories);
	if (!endpoints) {
		return false;
	}
	if (endpoints.from === endpoints.to) {
		const keptCategory = showStartNode
			? endpoints.fromCategory
			: endpoints.toCategory;
		return category !== keptCategory;
	}
	return !(showStartNode && endpoints.fromCategory === category);
};
