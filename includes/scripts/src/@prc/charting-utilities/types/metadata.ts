export type Metadata = {
	active: boolean;
	title: string;
	subtitle: string;
	note: string;
	source: string;
	tag: string;
	alt: string;
	/** Set at render time when the page shows a Data button for the chart. */
	hasDataTable?: boolean;
};
