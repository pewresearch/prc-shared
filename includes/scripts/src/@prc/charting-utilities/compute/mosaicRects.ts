import type { FlatData } from '../types/flatData';

export type MosaicSegment = {
	seriesKey: string;
	value: number;
	/** Share of the column total, 0–1. */
	share: number;
	x: number;
	y: number;
	width: number;
	height: number;
};

export type MosaicColumn = {
	key: string;
	row: FlatData;
	/** Weight that sized the column width (width column value, or the row total). */
	weight: number;
	/** Start and size of the column along the band axis (x when vertical, y when horizontal). */
	x: number;
	width: number;
	/** Centre of the column along the band axis, for placing its axis tick. */
	center: number;
	/** Segments in series order, the first series at the bottom (or left when horizontal). */
	segments: MosaicSegment[];
};

type MosaicInput = {
	rows: FlatData[];
	seriesKeys: string[];
	getColumnKey: (row: FlatData) => string;
	/** Column whose value sizes each column's width. Defaults to the sum of the series values. */
	widthKey?: string | null;
	width: number;
	height: number;
	/** Pixels between neighbouring columns (horizontal). */
	columnGap: number;
	/** Pixels between neighbouring segments in a column (vertical). */
	segmentGap: number;
	/**
	 * `percent` (default) stretches every column to the full height. `value`
	 * draws heights from the values on one shared scale, so columns end at
	 * different heights.
	 */
	stackMode?: 'percent' | 'value';
	/** Value that fills the full height in `value` mode. */
	valueMax?: number;
	/** `horizontal` stacks bands top to bottom with segments running left to right. */
	orientation?: 'vertical' | 'horizontal';
};

const positiveNumber = (value: unknown): number => {
	const number = Number(value);
	return Number.isFinite(number) && number > 0 ? number : 0;
};

const layoutColumns = (input: MosaicInput): { columns: MosaicColumn[] } => {
	const {
		rows,
		seriesKeys,
		getColumnKey,
		widthKey,
		width,
		height,
		columnGap,
		segmentGap,
		stackMode = 'percent',
		valueMax = 0,
	} = input;
	const sized = rows
		.map((row) => {
			const values = seriesKeys.map((seriesKey) => ({
				seriesKey,
				value: positiveNumber(row[seriesKey]),
			}));
			const total = values.reduce((sum, { value }) => sum + value, 0);
			const weight = widthKey ? positiveNumber(row[widthKey]) : total;
			return {
				row,
				values: values.filter(({ value }) => value > 0),
				total,
				weight,
			};
		})
		.filter(({ total, weight }) => total > 0 && weight > 0);

	if (sized.length === 0) {
		return { columns: [] };
	}

	const totalWeight = sized.reduce((sum, { weight }) => sum + weight, 0);
	const availableWidth = Math.max(0, width - columnGap * (sized.length - 1));
	let cursorX = 0;

	const columns = sized.map(({ row, values, total, weight }) => {
		const columnWidth = (weight / totalWeight) * availableWidth;
		const isValueMode = stackMode === 'value';
		const availableHeight = Math.max(
			0,
			height - segmentGap * (values.length - 1)
		);
		const pixelsPerValue = valueMax > 0 ? height / valueMax : 0;
		let cursorY = height;

		const segments = values.map(({ seriesKey, value }, index) => {
			const valueHeight = value * pixelsPerValue;
			const isTop = index === values.length - 1;
			// Value mode keeps every segment top on its value, so the gap eats the lower segment.
			const segmentHeight = isValueMode
				? Math.max(0, valueHeight - (isTop ? 0 : segmentGap))
				: (value / total) * availableHeight;
			const segmentY = cursorY - segmentHeight;
			const segment: MosaicSegment = {
				seriesKey,
				value,
				share: value / total,
				x: cursorX,
				y: segmentY,
				width: columnWidth,
				height: segmentHeight,
			};
			cursorY = isValueMode
				? cursorY - valueHeight
				: cursorY - segmentHeight - segmentGap;
			return segment;
		});

		const column: MosaicColumn = {
			key: getColumnKey(row),
			row,
			weight,
			x: cursorX,
			width: columnWidth,
			center: cursorX + columnWidth / 2,
			segments,
		};
		cursorX += columnWidth + columnGap;
		return column;
	});

	return { columns };
};

/**
 * Lays out a mosaic: one column per row, as wide as the row's weight, cut into
 * segments as tall as each series' share of that row. Gaps come out of the
 * available space, so the rects never overlap or overflow the box.
 *
 * @param input Rows, series, box size, and the two gaps.
 */
export const computeMosaicRects = (
	input: MosaicInput
): { columns: MosaicColumn[] } => {
	if (input.orientation !== 'horizontal') {
		return layoutColumns(input);
	}
	// Lay out upright in a box turned on its side, then turn every rect back:
	// the bottom of a column becomes the left of a band.
	const { columns } = layoutColumns({
		...input,
		width: input.height,
		height: input.width,
	});
	return {
		columns: columns.map((column) => ({
			...column,
			segments: column.segments.map((segment) => ({
				...segment,
				x: input.width - segment.y - segment.height,
				y: segment.x,
				width: segment.height,
				height: segment.width,
			})),
		})),
	};
};
