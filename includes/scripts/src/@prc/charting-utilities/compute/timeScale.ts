import { scaleUtc } from '@visx/scale';

type TimeScaleConfig = {
	domain: [Date, Date];
	range: [number, number];
};

/**
 * The time scale every chart uses for a time x axis. Chart Dates are UTC
 * calendar days, so the scale is UTC: every day is the same width and ticks
 * fall on the same days for every viewer.
 *
 * @param config        Domain (chart Dates) and pixel range.
 * @param config.domain Start and end chart Dates.
 * @param config.range  Start and end pixels.
 */
export function createTimeScale({ domain, range }: TimeScaleConfig) {
	return scaleUtc({ domain, range });
}
