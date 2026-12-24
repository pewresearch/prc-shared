import type { FlatData } from '../types/flatData';
import { TableData } from '../types/tableData';
import { stripRichText } from '../utilities/richText';

type AriaProps = {
	chartType: string;
	data: FlatData;
	tableData?: TableData;
	alt: string;
	title?: string;
	hasDataTable?: boolean;
};

const DATA_TABLE_HINT = 'Full data in the table under the Data button.';

const isValidArray = (arr: unknown): arr is unknown[] => {
	return Array.isArray(arr) && arr.length > 0;
};

const filterValidItems = <T>(items: T[]): T[] => {
	return items.filter((item) => item !== null && item !== undefined);
};

const filterInternalKeys = (
	keys: string[]
): { filteredKeys: string[]; indexesToRemove: number[] } => {
	const indexesToRemove: number[] = [];
	const filteredKeys = keys.filter((key, index) => {
		if (key.startsWith('__')) {
			indexesToRemove.push(index);
			return false;
		}
		return true;
	});

	return { filteredKeys, indexesToRemove };
};

const formatDataValues = (
	items: unknown[],
	indexesToRemove: number[] = []
): string => {
	return items
		.map((item) => {
			const values = Object.values(item as object);
			const filteredValues = values.filter(
				(_, index) => !indexesToRemove.includes(index)
			);
			return `[${filteredValues.join(', ')}]`;
		})
		.join(', ');
};

const formatRowValues = (
	rows: string[][],
	indexesToRemove: number[] = []
): string => {
	return rows
		.map((row) => {
			const filteredRow = row.filter(
				(_, index) => !indexesToRemove.includes(index)
			);
			return `[${filteredRow.join(', ')}]`;
		})
		.join(', ');
};

const normalizeText = (text: string): string =>
	stripRichText(text).replace(/\s+/g, ' ').trim().toLowerCase();

/**
 * Whether alt text was written by an author rather than filled in by Chart
 * Builder. The editor used to copy the title into alt, and older charts saved
 * the old default sentence ("A bar chart showing that {title}." or "A bar
 * chart."). A "showing that" sentence about anything but the current title
 * may be the author's own words, so it counts as authored.
 *
 * @param alt   Stored alt text.
 * @param title Chart title.
 */
export const isAuthoredAlt = (alt: string, title = ''): boolean => {
	const cleanAlt = normalizeText(alt || '');
	if (!cleanAlt) {
		return false;
	}
	const cleanTitle = normalizeText(title || '');
	if (cleanAlt === cleanTitle) {
		return false;
	}
	const oldSentence = cleanAlt.match(
		/^an? .+? chart(?: showing that (.+?))?\.?$/
	);
	if (!oldSentence) {
		return true;
	}
	const subject = oldSentence[1];
	return (
		subject !== undefined &&
		subject.replace(/\.+$/, '') !== cleanTitle.replace(/\.+$/, '')
	);
};

/**
 * Default screen reader label, following the W3C pattern for complex images:
 * a short description that names the chart and says where the full data is.
 * Chart titles are descriptive, so the title names what the chart shows.
 *
 * @param chartType    Readable chart type from the renderer.
 * @param title        Chart title.
 * @param hasDataTable Whether the page shows a Data button for this chart.
 */
const getDefaultLabel = (
	chartType: string,
	title: string,
	hasDataTable: boolean
): string => {
	const typeName = chartType.trim().replace(/^an?\s+/i, '');
	const name = typeName.charAt(0).toUpperCase() + typeName.slice(1);
	const subject = stripRichText(title || '')
		.replace(/\s+/g, ' ')
		.trim()
		.replace(/\.+$/, '');
	const label = subject ? `${name} showing ${subject}.` : `${name}.`;
	return hasDataTable ? `${label} ${DATA_TABLE_HINT}` : label;
};

const createAriaAttributes = (keys: string, values: string, label: string) => {
	if (keys.length === 0 || values.length === 0) {
		return {};
	}

	return {
		role: 'img',
		'aria-label': label,
		'aria-datavariables': keys,
		'aria-datavaluearray': values,
	};
};

const processDataArray = (data: FlatData, label: string) => {
	if (!isValidArray(data) || !data[0]) {
		return {};
	}

	const allKeys = Object.keys(data[0]);
	const { filteredKeys, indexesToRemove } = filterInternalKeys(allKeys);
	const keys = filteredKeys.join(', ');
	const validData = filterValidItems(data);
	const values = formatDataValues(validData, indexesToRemove);

	return createAriaAttributes(keys, values, label);
};

const processTableData = (tableData: TableData, label: string) => {
	const { header, rows } = tableData;

	if (!isValidArray(header) || !isValidArray(rows)) {
		return {};
	}

	const { filteredKeys: filteredHeader, indexesToRemove } =
		filterInternalKeys(header);
	const keys = filteredHeader.join(', ');
	const validRows = filterValidItems(rows).filter((row) => isValidArray(row));
	const values = formatRowValues(validRows as string[][], indexesToRemove);

	return createAriaAttributes(keys, values, label);
};

export const getAria = (props: AriaProps) => {
	const {
		chartType,
		data,
		tableData,
		alt,
		title,
		hasDataTable = false,
	} = props;

	// Return empty object if no data is available
	if (!data && !tableData) {
		return {};
	}

	const label = isAuthoredAlt(alt, title)
		? alt
		: getDefaultLabel(chartType, title || '', hasDataTable);

	// Use table data if available, otherwise fall back to processed data
	if (tableData) {
		return processTableData(tableData, label);
	}

	return processDataArray(data, label);
};
