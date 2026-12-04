import React from 'react';
import {
	abbreviateNumber,
	newDateByFormat,
	decodeHtmlEntities,
} from '../utilities/helpers';
import { stripRichText } from '../utilities/richText';
import { bandTimeTicks, isBandScale } from './bandTimeTicks';
import { resolveTickLabelEntry } from '../utilities/tickLabelKeys';
import type { TickLabelEntries } from '../utilities/tickLabelKeys';
import { utcFormat } from 'd3-time-format';
import { independentAxis, dependentAxis } from '../types/configTypes';
import { AxisScale, AxisScaleOutput } from '@visx/axis';

// sanity check to catch old date formats with single quotes
const replaceStraightQuotesWithFancy = (dateFormat: string) => {
	if (!dateFormat) return dateFormat;
	// replace "'%y" with "\u2019%y"
	// eg. '18 -> \u201918
	return dateFormat.replace("'%y", '\u2019%y');
};

const formatTicks = (
	config: independentAxis | dependentAxis,
	t: number | Date | string,
	inputDateFormat?: string | null,
	panelKey?: string | null
) => {
	// Per-tick custom labels (from editor popover).
	// Values may be a plain string (legacy) or a style object { text?, fill?, ... }.
	const customTickLabels = (config as any).customTickLabels as
		| TickLabelEntries
		| undefined;
	if (customTickLabels) {
		const entry = resolveTickLabelEntry(customTickLabels, t, panelKey);
		if (entry !== undefined && entry !== '') {
			if (typeof entry === 'object' && entry !== null) {
				// New format — only override the label text if explicitly set
				if (entry.text && entry.text !== '') return entry.text;
				// Has a style-only customization; fall through to default formatting
			} else if (typeof entry === 'string' && entry !== '') {
				return entry; // legacy string format
			}
		}
	}

	if (
		config.customTickFormat &&
		typeof config.customTickFormat === 'function'
	) {
		return config.customTickFormat(t);
	}

	if (config.scale === 'time') {
		config = config as independentAxis;

		const dateValue =
			typeof t === 'string'
				? newDateByFormat(t, inputDateFormat)
				: (t as Date);

		// Format the parsed date using the output format
		const d3DateFormat = utcFormat(
			replaceStraightQuotesWithFancy(config.dateFormat)
		);

		const formattedDate = d3DateFormat(dateValue);

		if (config.tickUnit) {
			if (config.tickUnitPosition === 'end') {
				return `${formattedDate}${config.tickUnit}`;
			}
			return `${config.tickUnit}${formattedDate}`;
		}
		return formattedDate;
	}
	t = t as number;
	if (config.abbreviateTicks) {
		if (config.tickUnit) {
			if (config.tickUnitPosition === 'end') {
				return `${abbreviateNumber(t, config.abbreviateTicksDecimals)}${
					config.tickUnit
				}`;
			}
			return `${config.tickUnit}${abbreviateNumber(
				t,
				config.abbreviateTicksDecimals
			)}`;
		}
		return abbreviateNumber(t, config.abbreviateTicksDecimals);
	}
	if (config.ticksToLocaleString) {
		if (config.tickUnit) {
			if (config.tickUnitPosition === 'end') {
				return `${t.toLocaleString()}${config.tickUnit}`;
			}
			return `${config.tickUnit}${t.toLocaleString()}`;
		}
		return t.toLocaleString();
	}
	if (config.tickUnit) {
		if (config.tickUnitPosition === 'end') {
			return `${t}${config.tickUnit}`;
		}
		return `${config.tickUnit}${t}`;
	}
	return `${t}`;
};

/**
 * Passthrough color handler for axis properties.
 * Colors are now pre-resolved to light-dark() CSS values by getConfig()
 * in prc-chart-builder, so this function only needs to handle the
 * empty/falsy case.
 * @param color
 */
const getColor = (color: string) => {
	if (!color) {
		return 'transparent';
	}
	return color;
};

const getAxisProps = (
	config: independentAxis | dependentAxis,
	scale: AxisScale<AxisScaleOutput>,
	inputDateFormat?: string | null,
	ticksComponent?: (props: any) => React.ReactElement,
	/** Small-multiples panel being drawn, so per-tick edits stay in their panel. */
	panelKey?: string | null
) => {
	const { axis, ticks, axisLabel, tickLabels } = config;

	const labelProps = {
		fill: getColor(axisLabel.fill),
		fontSize: axisLabel.fontSize,
		textAnchor: axisLabel.textAnchor,
		dy: axisLabel.dy,
		dx: axisLabel.dx,
		fontFamily: axisLabel.fontFamily,
		verticalAnchor: axisLabel.verticalAnchor,
		angle: axisLabel.angle,
		width: axisLabel.maxWidth,
	};
	// visx draws the axis label as plain text, so the ticks component draws
	// it instead and keeps the label's rich text formatting.
	const axisTitle = config.label
		? {
				text: config.label,
				offset: axisLabel.padding,
				tickLength: ticks.size,
				props: labelProps,
			}
		: null;

	let parsedTickValues = config.tickValues;
	if (config.scale === 'time' && config.tickValues) {
		parsedTickValues = isBandScale(scale)
			? bandTimeTicks(config.tickValues, scale, inputDateFormat)
			: (config.tickValues.map((tick) => {
					// If it's already a Date, return it
					if (tick instanceof Date) {
						return tick;
					}
					// If it's a string or number, parse it
					return newDateByFormat(String(tick), inputDateFormat);
				}) as any);
	}

	return {
		scale,
		hideAxisLine: !config.active,
		hideTicks: !config.active,
		stroke: getColor(axis.stroke),
		strokeWidth: axis.strokeWidth,
		tickStroke: getColor(axis.stroke),
		tickLength: ticks.size,
		hideZero: !config.showZero,
		label:
			config.label && !ticksComponent ? stripRichText(config.label) : '',
		labelOffset: axisLabel.padding,
		numTicks: config.tickCount,
		tickValues:
			config.scale === 'time'
				? (parsedTickValues as Date[] | undefined)
				: (parsedTickValues as number[] | undefined),
		labelProps,
		tickFormat: (t: any) => {
			if (t === null) return '';
			const formatted = formatTicks(config, t, inputDateFormat, panelKey);
			return formatted !== null ? decodeHtmlEntities(formatted) : '';
		},
		ticksComponent:
			ticksComponent &&
			((props: any) => ticksComponent({ ...props, axisTitle })),
		// Function form: visx calls this per-tick so we can apply per-tick style overrides.
		tickLabelProps: (tick: any) => {
			const customTickLabels = (config as any).customTickLabels as
				| TickLabelEntries
				| undefined;
			const entry = resolveTickLabelEntry(
				customTickLabels,
				tick,
				panelKey
			);
			const custom =
				typeof entry === 'object' && entry !== null ? entry : {};
			return {
				fill: custom.fill ?? getColor(tickLabels.fill),
				fontSize: custom.fontSize ?? tickLabels.fontSize,
				fontWeight: custom.fontWeight ?? undefined,
				fontStyle: custom.fontStyle ?? undefined,
				textAnchor: tickLabels.textAnchor,
				dx: (tickLabels.dx ?? 0) + (Number(custom.offsetX) || 0),
				dy: (tickLabels.dy ?? 0) + (Number(custom.offsetY) || 0),
				fontFamily: tickLabels.fontFamily,
				verticalAnchor: tickLabels.verticalAnchor,
				angle: tickLabels.angle,
				width: tickLabels.maxWidth,
			};
		},
	};
};

export { getAxisProps };
