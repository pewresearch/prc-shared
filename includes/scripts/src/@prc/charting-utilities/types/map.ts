export type MapProjectionPreset =
	| 'default'
	// Broadest2019
	| 'americas'
	| 'asia'
	| 'europe'
	| 'middle-east-north-africa'
	| 'sub-saharan-africa'
	// Broad2019
	| 'africa'
	| 'asia-pacific'
	| 'latin-america-and-the-caribbean'
	| 'middle-east'
	| 'north-america'
	// Sub2019
	| 'caribbean'
	| 'central-america'
	| 'central-asia'
	| 'east-asia'
	| 'eastern-europe'
	| 'north-africa'
	| 'oceania'
	| 'south-america'
	| 'south-asia'
	| 'western-europe'
	// Continent (true-geographic)
	| 'continent-africa'
	| 'continent-asia'
	| 'continent-europe'
	| 'continent-north-america'
	| 'continent-south-america'
	| 'continent-oceania'
	| 'custom';

export type MapTopologyRegion = MapProjectionPreset; // Same options but controls which topology file to load

export type Map = {
	ignoreSmallStateLabels: boolean;
	ignoredLabels: string[];
	abbreviateLabels: boolean;
	blockRectSize: number;
	pathBackgroundFill: string;
	pathStroke: string;
	pathStrokeWidth: number;
	showCountyBoundaries: boolean;
	/** `map-usa-block` and `map-usa-hex` only. When false, DC's cell is left empty. */
	showDistrictOfColumbia: boolean;
	showStateBoundaries: boolean;
	zoomActive: boolean;
	// Projection controls for custom map views
	projectionPreset: MapProjectionPreset; // Which preset projection to use (or 'custom')
	topologyRegion: MapTopologyRegion; // Which regional topology file to load (independent of projection)
	centerLongitude: number;
	centerLatitude: number;
	rotateLambda: number; // yaw
	rotatePhi: number; // pitch
	rotateGamma: number; // roll
	customScale: number; // scale multiplier (1 = default fitSize)
	// Bubble-mode styling — consumed when dataRender.mapStyle === 'bubble' or 'geo-points'.
	bubble: {
		minRadius: number;
		maxRadius: number;
		/** Optional shared upper bound for bubble-size scales. */
		maxValue?: number;
		opacity: number;
		stroke: string;
		strokeWidth: number;
	};
	// Spike-mode styling — consumed when dataRender.mapStyle === 'spike'.
	spike?: {
		/** Pixel height of the tallest spike. */
		maxHeight: number;
		/** Pixel width of each spike's base. */
		width: number;
		/** Optional shared upper bound for spike-height scales. */
		maxValue?: number;
		/** Fill opacity; the outline stays solid so overlapping spikes read. */
		opacity: number;
		/** Outline color. Defaults to the series color. */
		stroke?: string;
		strokeWidth: number;
	};
	/**
	 * Explicit lat/lon point overlay. Used when dataRender.mapStyle === 'geo-points'
	 * (regional bubbles, locator markers) instead of joining rows to topology features.
	 */
	geoPoints?: {
		latitudeColumn: string;
		longitudeColumn: string;
		labelColumn?: string;
		sizeCategory?: string;
		/** When set, draw fixed-radius markers (locator) instead of sized bubbles. */
		fixedRadius?: number;
		/**
		 * Marker fill. Defaults to the series colour, which makes the marker
		 * vanish into an identically-filled polygon beneath it — set this when
		 * the marker has to stay legible on top of its own country.
		 */
		fill?: string;
	};
	// Globe styling/interaction — consumed by the orthographic world map
	// (layout.type === 'map-world-orthographic').
	globe: {
		sphereFill: string; // ocean / background disc fill
		showGraticule: boolean; // lat/long grid lines
		graticuleStroke: string;
		autoSpin: boolean; // continuous rotation animation
		spinSpeed: number; // degrees of longitude per animation frame
		dragToRotate: boolean; // pointer drag rotates the globe
		showPlayPause: boolean; // overlay play/pause control for rotation
		playPausePosition: 'bottom-left' | 'bottom-right';
		/**
		 * Which world topology the globe loads.
		 * - `full` — countries-50m (default; richer coastlines)
		 * - `locator` — countries-locator (low-res, broader country coverage;
		 *   sized for small decorative globes)
		 */
		topology?: 'full' | 'locator';
	};
};
