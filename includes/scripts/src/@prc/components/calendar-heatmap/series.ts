/** Month (`MM`) => count. */
export type MonthCounts = Record<string, number | string>;

/** Month (`MM`) => day (`DD`) => count. */
export type DayCounts = Record<string, Record<string, number | string>>;

/**
 * Twelve month totals for one year. Months with no data are zero.
 *
 * @param months Month counts for the year.
 */
export function monthValues(months: MonthCounts = {}): number[] {
	return Array.from({ length: 12 }, (_, index) => {
		const key = String(index + 1).padStart(2, '0');
		return Number(months[key]) || 0;
	});
}

/**
 * One total per calendar day of a month. Days with no data are zero.
 *
 * @param days  Day counts for the month.
 * @param year  Four-digit year.
 * @param month `01`–`12`.
 */
export function dayValues(
	days: Record<string, number | string> = {},
	year: string,
	month: string
): number[] {
	const length = new Date(Number(year), Number(month), 0).getDate();
	return Array.from({ length }, (_, index) => {
		const day = index + 1;
		return (
			Number(days[String(day).padStart(2, '0')] || days[String(day)]) || 0
		);
	});
}

export function sum(values: number[]): number {
	return values.reduce((total, value) => total + value, 0);
}
