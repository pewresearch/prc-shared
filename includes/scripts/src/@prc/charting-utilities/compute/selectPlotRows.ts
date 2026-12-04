import type { DataRender } from '../types/dataRender';
import { parseIsoInstantInZone } from '../utilities/chartDates';

function calendarDay(date: Date): string {
	const year = date.getUTCFullYear();
	const month = String(date.getUTCMonth() + 1).padStart(2, '0');
	const day = String(date.getUTCDate()).padStart(2, '0');
	return `${year}-${month}-${day}`;
}

/**
 * A row's x value as a filter key. A chart Date is a UTC calendar day and a
 * saved block holds an instant, so both become the same `YYYY-MM-DD`.
 *
 * @param value Row value.
 */
export function canonicalRowValue(value: unknown): string {
	if (value === null || value === undefined) {
		return '';
	}
	if (value instanceof Date) {
		return calendarDay(value);
	}
	const text = String(value).trim();
	const instant = parseIsoInstantInZone(text);
	return instant ? calendarDay(instant) : text;
}

function rowSurvives(
	row: unknown,
	column: string,
	excludeSet: Set<string>
): boolean {
	if (row === null || typeof row !== 'object') {
		return true;
	}
	return !excludeSet.has(
		canonicalRowValue((row as Record<string, unknown>)[column])
	);
}

export function selectPlotRows<T>(
	data: T,
	dataRender: Pick<DataRender, 'x' | 'rowFilter'> | null | undefined
): T {
	const exclude = dataRender?.rowFilter?.exclude;
	if (!exclude || exclude.length === 0) {
		return data;
	}
	if (!Array.isArray(data)) {
		return data;
	}

	const column = dataRender?.rowFilter?.column || dataRender?.x || 'x';
	const excludeSet = new Set(exclude.map(canonicalRowValue));

	if (0 < data.length && Array.isArray(data[0])) {
		return data.map((inner) => {
			if (!Array.isArray(inner)) {
				return inner;
			}
			return inner.filter((row) => rowSurvives(row, column, excludeSet));
		}) as T;
	}

	return data.filter((row) => rowSurvives(row, column, excludeSet)) as T;
}
