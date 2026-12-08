/** `line` joins the lowest and highest values. `arrow` points from the first series to the last with an open head; `arrow-closed` uses a filled head. */
export type ConnectorStyle = 'line' | 'arrow' | 'arrow-closed';

export type DotPlot = {
	connectPoints: boolean;
	connectorStyle: ConnectorStyle;
	arrowHeadLength: number;
	arrowHeadWidth: number;
	/** Draw a dot at the start of each arrow. The arrowhead end never gets a dot. Applies when `connectorStyle` is an arrow style. */
	arrowShowStartNode: boolean;
	connectingLine: {
		strokeWidth: number;
		stroke: string;
		strokeOpacity: number;
		strokeDasharray: string;
	};
};
