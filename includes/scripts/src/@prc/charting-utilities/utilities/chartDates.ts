/**
 * Chart dates are calendar days, not moments in time. A chart looks the same
 * to every viewer and every author, so no chart code reads a viewer's zone.
 *
 * The model:
 *
 * - A chart `Date` is the calendar day (and wall-clock time, when a chart has
 *   one) written in UTC fields. January 1 2026 is `2026-01-01T00:00:00Z` for
 *   everyone. UTC has no DST changes and no skipped days, so scales, ticks,
 *   formatters and filters all use UTC APIs (`scaleUtc`, `utcFormat`,
 *   `getUTC*`).
 * - The chart builder saves a time x value as the instant of midnight on that
 *   calendar day in `CHART_AUTHORING_TIME_ZONE`, for example
 *   `2026-01-01T05:00:00.000Z`. `parseChartDate` reads that instant back as
 *   the calendar day it has in the authoring zone, once, when the value
 *   enters the chart.
 */

/**
 * The zone chart authors write dates in. A stored time x value is the instant
 * of a wall-clock time in this zone, so it must be read back in this zone.
 */
export const CHART_AUTHORING_TIME_ZONE = 'America/New_York';

const ISO_DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const ISO_YEAR_MONTH_PATTERN = /^(\d{4})(?:-(\d{2}))?$/;
const ISO_ZONELESS_PATTERN =
	/^(\d{4})-(\d{2})-(\d{2})[T ](\d{2}):(\d{2})(?::(\d{2})(?:\.(\d{1,9}))?)?$/;
const ISO_INSTANT_PATTERN =
	/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d+)?)?(Z|[+-]\d{2}:?\d{2})$/i;
const TRAILING_ZONE_PATTERN = /(?:\bGMT|\bUTC|Z|[+-]\d{2}:?\d{2})$/i;

const wallClockFormatters = new Map<string, Intl.DateTimeFormat>();

function getWallClockFormatter(timeZone: string): Intl.DateTimeFormat {
	let formatter = wallClockFormatters.get(timeZone);
	if (!formatter) {
		formatter = new Intl.DateTimeFormat('en-US', {
			timeZone,
			hourCycle: 'h23',
			year: 'numeric',
			month: 'numeric',
			day: 'numeric',
			hour: 'numeric',
			minute: 'numeric',
			second: 'numeric',
		});
		wallClockFormatters.set(timeZone, formatter);
	}
	return formatter;
}

type WallClock = {
	year: number;
	month: number;
	day: number;
	hour: number;
	minute: number;
	second: number;
};

function wallClockInZone(instant: Date, timeZone: string): WallClock {
	const parts: Record<string, number> = {};
	for (const part of getWallClockFormatter(timeZone).formatToParts(instant)) {
		if (part.type !== 'literal') {
			parts[part.type] = Number(part.value);
		}
	}
	return parts as WallClock;
}

/**
 * A chart Date for the given calendar fields.
 *
 * `new Date(Date.UTC(...))` maps years 0–99 to 1900–1999, so the year goes
 * through `setUTCFullYear`.
 *
 * @param year         Full year.
 * @param monthIndex   Month, 0–11.
 * @param day          Day of month.
 * @param hours
 * @param minutes
 * @param seconds
 * @param milliseconds
 */
export function calendarDate(
	year: number,
	monthIndex: number,
	day: number,
	hours = 0,
	minutes = 0,
	seconds = 0,
	milliseconds = 0
): Date {
	const date = new Date(0);
	date.setUTCFullYear(year, monthIndex, day);
	date.setUTCHours(hours, minutes, seconds, milliseconds);
	return date;
}

function wallClockToCalendarDate(
	wallClock: WallClock,
	milliseconds: number
): Date {
	return calendarDate(
		wallClock.year,
		wallClock.month - 1,
		wallClock.day,
		wallClock.hour,
		wallClock.minute,
		wallClock.second,
		milliseconds
	);
}

function zoneOffsetMs(instantMs: number, timeZone: string): number {
	const instant = new Date(instantMs);
	return (
		wallClockToCalendarDate(
			wallClockInZone(instant, timeZone),
			0
		).getTime() -
		(instantMs - instant.getUTCMilliseconds())
	);
}

/**
 * Read an ISO `YYYY-MM-DD` string as that calendar day. A bare day has no
 * zone, so it names the same day everywhere.
 *
 * @param value String to read.
 * @return Chart Date, or null when the value is not an ISO day.
 */
export function parseIsoDate(value: string): Date | null {
	const match = ISO_DATE_PATTERN.exec(value);
	if (!match) {
		return null;
	}
	const date = calendarDate(
		Number(match[1]),
		Number(match[2]) - 1,
		Number(match[3])
	);
	return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Read an ISO instant (`…T05:00:00.000Z`, `…T00:00-05:00`) as the wall-clock
 * time it has in the authoring zone.
 *
 * @param value    String to read.
 * @param timeZone Zone the instant was written in.
 * @return Chart Date, or null when the value is not an ISO instant.
 */
export function parseIsoInstantInZone(
	value: string,
	timeZone: string = CHART_AUTHORING_TIME_ZONE
): Date | null {
	if (!ISO_INSTANT_PATTERN.test(value)) {
		return null;
	}
	const instant = new Date(value);
	if (Number.isNaN(instant.getTime())) {
		return null;
	}
	return wallClockToCalendarDate(
		wallClockInZone(instant, timeZone),
		instant.getUTCMilliseconds()
	);
}

/**
 * The instant at which the authoring zone shows the wall-clock time of a chart
 * Date. The inverse of `parseIsoInstantInZone`: the chart day Jan 1 maps to
 * Eastern midnight Jan 1, the instant the chart builder saves.
 *
 * @param date     Chart Date.
 * @param timeZone Zone to express the wall clock in.
 */
export function chartDateToInstantInZone(
	date: Date,
	timeZone: string = CHART_AUTHORING_TIME_ZONE
): Date {
	const wallClockMs = date.getTime();
	// A second pass picks up a DST change between the guess and the answer.
	const guess = wallClockMs - zoneOffsetMs(wallClockMs, timeZone);
	return new Date(wallClockMs - zoneOffsetMs(guess, timeZone));
}

function parseZonelessDateTime(value: string): Date | null {
	const match = ISO_ZONELESS_PATTERN.exec(value);
	if (!match) {
		return null;
	}
	const date = calendarDate(
		Number(match[1]),
		Number(match[2]) - 1,
		Number(match[3]),
		Number(match[4]),
		Number(match[5]),
		Number(match[6] ?? 0),
		Number((match[7] ?? '0').padEnd(3, '0').slice(0, 3))
	);
	return Number.isNaN(date.getTime()) ? null : date;
}

function parseYearOrMonth(value: string): Date | null {
	const match = ISO_YEAR_MONTH_PATTERN.exec(value);
	if (!match) {
		return null;
	}
	const date = calendarDate(Number(match[1]), Number(match[2] ?? 1) - 1, 1);
	return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Last resort for strings the formats above do not cover ("Jan 5, 2020").
 * Native parsing reads a zone-less string as local time, so the local fields
 * are the written wall clock. A string that names a zone is an instant and is
 * read in the authoring zone like an ISO instant.
 *
 * @param value String to read.
 */
function parseNativeString(value: string): Date {
	const native = new Date(value);
	if (Number.isNaN(native.getTime())) {
		return native;
	}
	if (TRAILING_ZONE_PATTERN.test(value)) {
		return wallClockToCalendarDate(
			wallClockInZone(native, CHART_AUTHORING_TIME_ZONE),
			native.getMilliseconds()
		);
	}
	return calendarDate(
		native.getFullYear(),
		native.getMonth(),
		native.getDate(),
		native.getHours(),
		native.getMinutes(),
		native.getSeconds(),
		native.getMilliseconds()
	);
}

/**
 * Convert a stored chart date to a chart Date that every viewer reads as the
 * same calendar day and wall-clock time.
 *
 * - Date: copied unchanged (already a chart Date).
 * - `YYYY-MM-DD`, `YYYY-MM`, `YYYY`: that calendar day.
 * - ISO instant with `Z` or an offset: its authoring-zone wall clock.
 * - Zone-less ISO date-time: that wall clock.
 * - Any other string: see `parseNativeString`.
 * - Number: milliseconds since the epoch, read as a chart Date.
 *
 * @param value Stored date.
 */
export function parseChartDate(value: Date | string | number): Date {
	if (value instanceof Date) {
		return new Date(value.getTime());
	}
	if (typeof value === 'string') {
		const trimmed = value.trim();
		return (
			parseIsoDate(trimmed) ??
			parseIsoInstantInZone(trimmed) ??
			parseZonelessDateTime(trimmed) ??
			parseYearOrMonth(trimmed) ??
			parseNativeString(trimmed)
		);
	}
	return new Date(value);
}

/**
 * A string that `parseChartDate` reads back as the same chart Date. `String`
 * of a Date uses the viewer's zone, so a Date row needs this instead.
 *
 * @param date Chart Date.
 * @return `YYYY-MM-DD` for a whole day, otherwise a zone-less date-time.
 */
export function chartDateToString(date: Date): string {
	const iso = date.toISOString();
	return iso.endsWith('T00:00:00.000Z') ? iso.slice(0, 10) : iso.slice(0, -1);
}
