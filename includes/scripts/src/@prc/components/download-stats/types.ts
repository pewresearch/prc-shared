import type { DayCounts, MonthCounts } from '../calendar-heatmap/series';

export type MonthSplit = {
	before: number;
	after: number;
	upload_day: string;
};

/**
 * Shape of a download-stats REST response. `log` and `daily` are keyed by year.
 */
export type DownloadStatsData = {
	total?: number | null;
	log?: Record<string, MonthCounts>;
	daily?: Record<string, DayCounts>;
	splits?: Record<string, MonthSplit>;
	new_data_uploaded?: string | null;
};
