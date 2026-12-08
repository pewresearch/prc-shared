export type Marimekko = {
	/**
	 * Table column whose value sets each column's width. When null, the width
	 * follows the sum of the series values in the row.
	 */
	widthKey: string | null;
	/**
	 * `percent` stretches every column to the full height (a classic marimekko).
	 * `value` draws heights from the values on the dependent axis, so columns
	 * of different totals end at different heights (a bar mekko).
	 */
	stackMode: 'percent' | 'value';
	/** Horizontal gap between neighbouring columns, in pixels */
	columnGap: number;
	/** Vertical gap between neighbouring segments within a column, in pixels */
	segmentGap: number;
};
