import apiFetch from '@wordpress/api-fetch';
import { __experimentalVStack as VStack } from '@wordpress/components';
import { useEffect, useState } from '@wordpress/element';
import { __, sprintf } from '@wordpress/i18n';
import styled from '@emotion/styled';
import type { ReactNode } from 'react';

import PeriodHeatmap from '../calendar-heatmap/period-heatmap';
import type { DownloadStatsData } from './types';

const Note = styled.p`
	font-size: 12px;
	margin: 0 0 8px;
`;

export type DownloadStatsProps<T extends DownloadStatsData> = {
	/** REST path that returns the stats. Nothing is fetched while it is null. */
	path: string | null;
	/** Unique ID for the heatmap controls. */
	id: string;
	/** Extra content shown between the all-time total and the period controls. */
	renderSummary?: (stats: T) => ReactNode;
};

function useStats<T>(path: string | null): T | null {
	const [stats, setStats] = useState<T | null>(null);

	useEffect(() => {
		if (!path) {
			return;
		}
		apiFetch<T>({ path, method: 'GET' })
			.then(setStats)
			.catch((error) => {
				// eslint-disable-next-line no-console
				console.error({ error });
			});
	}, [path]);

	return stats;
}

/**
 * All-time total, year and month pickers, and a heatmap of months or days.
 *
 * When the response has a split for a month, the month shows `before|after` and
 * its day grid highlights the split day.
 *
 * @param props               Component props.
 * @param props.path          REST path that returns the stats.
 * @param props.id            Unique ID for the heatmap controls.
 * @param props.renderSummary Extra content above the period controls.
 */
export default function DownloadStats<
	T extends DownloadStatsData = DownloadStatsData,
>({ path, id, renderSummary }: DownloadStatsProps<T>) {
	const stats = useStats<T>(path);

	return (
		<VStack spacing={4}>
			{stats?.total !== null && stats?.total !== undefined && (
				<Note>
					{sprintf(
						/* translators: %s: total download count */
						__('All-time downloads: %s', 'prc-components'),
						Number(stats.total).toLocaleString()
					)}
				</Note>
			)}
			{stats && renderSummary?.(stats)}
			<PeriodHeatmap
				id={id}
				years={Object.keys(stats?.log || {})}
				log={stats?.log}
				daily={stats?.daily}
				text={{
					yearTotal: (total) =>
						sprintf(
							/* translators: %s: yearly total */
							__('Year total: %s', 'prc-components'),
							total
						),
					dayTotal: (month, total) =>
						sprintf(
							/* translators: 1: month label 2: day total */
							__('Daily total for %1$s: %2$s', 'prc-components'),
							month,
							total
						),
					openMonth: (month) =>
						sprintf(
							/* translators: %s: month abbreviation */
							__('View daily downloads for %s', 'prc-components'),
							month
						),
					noDays: __(
						'No daily download data for this month yet.',
						'prc-components'
					),
				}}
				renderMonthValue={(value, year, month) => {
					const split = stats?.splits?.[`${year}-${month}`];
					return split ? `${split.before}|${split.after}` : value;
				}}
				getDayDetail={(year, month) => {
					const split = stats?.splits?.[`${year}-${month}`];
					if (!split) {
						return {};
					}
					return {
						highlightIndex:
							stats?.new_data_uploaded && split.upload_day
								? Number(split.upload_day) - 1
								: null,
						note: (
							<Note>
								{sprintf(
									/* translators: 1: before count 2: after count 3: upload day */
									__(
										'New data split (day %3$s): %1$s before · %2$s after',
										'prc-components'
									),
									split.before.toLocaleString(),
									split.after.toLocaleString(),
									split.upload_day
								)}
							</Note>
						),
					};
				}}
			/>
		</VStack>
	);
}

export type { DownloadStatsData, MonthSplit } from './types';
