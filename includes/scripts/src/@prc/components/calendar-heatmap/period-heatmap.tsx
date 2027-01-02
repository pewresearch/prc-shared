import {
	BaseControl,
	__experimentalVStack as VStack,
} from '@wordpress/components';
import { useState } from '@wordpress/element';
import type { ReactNode } from 'react';

import CalendarHeatmap from './index';
import AnalyticsPeriodControls from './analytics-period-controls';
import { MONTH_LABELS, monthKeyFromIndex } from './types';
import { dayValues, monthValues, sum } from './series';
import type { DayCounts, MonthCounts } from './series';

export type PeriodHeatmapProps = {
	/** Unique ID for the heatmap controls. */
	id: string;
	/** Four-digit years, in the order the year picker lists them. */
	years: string[];
	/** Year => month (`MM`) => count. */
	log?: Record<string, MonthCounts>;
	/** Year => month (`MM`) => day (`DD`) => count. */
	daily?: Record<string, DayCounts>;
	/** Wording that names what is counted. Totals arrive already formatted. */
	text: {
		yearTotal: (total: string) => string;
		dayTotal: (month: string, total: string) => string;
		openMonth: (month: string) => string;
		noDays: string;
	};
	/** Shortens large counts. Each cell then shows the full number on hover. */
	formatValue?: (value: number) => string;
	/** Replaces the value shown in a month cell. */
	renderMonthValue?: (
		value: number,
		year: string,
		month: string
	) => ReactNode;
	/** Extra content and a highlighted cell for the day grid of one month. */
	getDayDetail?: (
		year: string,
		month: string
	) => { note?: ReactNode; highlightIndex?: number | null };
};

/**
 * Year and month pickers over a heatmap: the months of a year, or the days of
 * one month.
 *
 * It starts on the current year, or the latest year when the data has no entry
 * for the current one.
 *
 * @param props                  Component props.
 * @param props.id               Unique ID for the heatmap controls.
 * @param props.years            Years, in the order the picker lists them.
 * @param props.log              Month counts by year.
 * @param props.daily            Day counts by year and month.
 * @param props.text             Wording that names what is counted.
 * @param props.formatValue      Shortens large counts.
 * @param props.renderMonthValue Replaces the value in a month cell.
 * @param props.getDayDetail     Extra content and highlight for a day grid.
 */
export default function PeriodHeatmap({
	id,
	years,
	log,
	daily,
	text,
	formatValue,
	renderMonthValue,
	getDayDetail,
}: PeriodHeatmapProps) {
	const [selectedYear, setSelectedYear] = useState(
		String(new Date().getFullYear())
	);
	const [selectedMonth, setSelectedMonth] = useState('');

	// A site clock can be in a different year from the browser's.
	if (years.length > 0 && !years.includes(selectedYear)) {
		setSelectedYear([...years].sort()[years.length - 1]);
	}

	const months = monthValues(log?.[selectedYear]);
	const days = selectedMonth
		? dayValues(
				daily?.[selectedYear]?.[selectedMonth],
				selectedYear,
				selectedMonth
			)
		: [];
	const dayTotal = sum(days);
	const detail = selectedMonth
		? getDayDetail?.(selectedYear, selectedMonth)
		: undefined;

	const formatTotal = (total: number) =>
		formatValue ? formatValue(total) : total.toLocaleString();
	const fullValue = formatValue
		? (value: number) => value.toLocaleString()
		: undefined;

	return (
		<VStack spacing={4}>
			<AnalyticsPeriodControls
				years={years}
				selectedYear={selectedYear}
				onYearChange={setSelectedYear}
				selectedMonth={selectedMonth}
				onMonthChange={setSelectedMonth}
			/>
			{!selectedMonth && (
				<BaseControl
					__nextHasNoMarginBottom
					id={id}
					help={text.yearTotal(formatTotal(sum(months)))}
				>
					<CalendarHeatmap
						values={months}
						onCellClick={(index) => {
							setSelectedMonth(monthKeyFromIndex(index));
						}}
						getCellAriaLabel={(_, index) =>
							text.openMonth(MONTH_LABELS[index])
						}
						getTooltipText={fullValue}
						renderValue={(value, index) => {
							if (renderMonthValue) {
								return renderMonthValue(
									value,
									selectedYear,
									monthKeyFromIndex(index)
								);
							}
							return formatValue ? formatValue(value) : value;
						}}
					/>
				</BaseControl>
			)}
			{selectedMonth && (
				<BaseControl
					__nextHasNoMarginBottom
					id={`${id}-daily`}
					help={text.dayTotal(
						MONTH_LABELS[Number(selectedMonth) - 1],
						formatTotal(dayTotal)
					)}
				>
					{detail?.note}
					{dayTotal === 0 ? (
						<p>{text.noDays}</p>
					) : (
						<CalendarHeatmap
							values={days}
							labels={days.map((_, index) =>
								String(index + 1).padStart(2, '0')
							)}
							getTooltipText={fullValue}
							renderValue={formatValue}
							highlightIndex={detail?.highlightIndex ?? null}
						/>
					)}
				</BaseControl>
			)}
		</VStack>
	);
}
