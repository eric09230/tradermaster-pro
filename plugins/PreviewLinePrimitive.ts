import { BitmapCoordinatesRenderingScope, CanvasRenderingTarget2D } from 'fancy-canvas';
import {
	AutoscaleInfo,
	Coordinate,
	IChartApi,
	ISeriesApi,
	ISeriesPrimitive,
	IPrimitivePaneRenderer,
	IPrimitivePaneView,
	Logical,
	SeriesType,
	Time,
} from 'lightweight-charts';

interface ViewPoint {
	x: Coordinate | null;
	y: Coordinate | null;
}

class PreviewLinePaneRenderer implements IPrimitivePaneRenderer {
	_p1: ViewPoint;
	_p2: ViewPoint;
	_options: PreviewLineOptions;

	constructor(p1: ViewPoint, p2: ViewPoint, options: PreviewLineOptions) {
		this._p1 = p1;
		this._p2 = p2;
		this._options = options;
	}

	draw(target: CanvasRenderingTarget2D) {
		target.useBitmapCoordinateSpace(scope => {
			if (
				this._p1.x === null ||
				this._p1.y === null ||
				this._p2.x === null ||
				this._p2.y === null
			)
				return;

			const ctx = scope.context;
			const x1Scaled = Math.round(this._p1.x * scope.horizontalPixelRatio);
			const y1Scaled = Math.round(this._p1.y * scope.verticalPixelRatio);
			const x2Scaled = Math.round(this._p2.x * scope.horizontalPixelRatio);
			const y2Scaled = Math.round(this._p2.y * scope.verticalPixelRatio);

			// Draw dashed preview line with transparency
			ctx.lineWidth = this._options.width * scope.verticalPixelRatio;
			ctx.strokeStyle = this._options.lineColor;
			ctx.setLineDash([10 * scope.horizontalPixelRatio, 5 * scope.horizontalPixelRatio]); // Dashed line
			ctx.beginPath();
			ctx.moveTo(x1Scaled, y1Scaled);
			ctx.lineTo(x2Scaled, y2Scaled);
			ctx.stroke();
			ctx.setLineDash([]); // Reset dash pattern

			// Draw large circle at first point (start point)
			const startRadius = 6 * scope.horizontalPixelRatio;
			ctx.fillStyle = this._options.lineColor;
			ctx.beginPath();
			ctx.arc(x1Scaled, y1Scaled, startRadius, 0, 2 * Math.PI);
			ctx.fill();

			// Draw hollow circle at second point (preview point)
			const endRadius = 4 * scope.horizontalPixelRatio;
			ctx.strokeStyle = this._options.lineColor;
			ctx.lineWidth = 2 * scope.verticalPixelRatio;
			ctx.beginPath();
			ctx.arc(x2Scaled, y2Scaled, endRadius, 0, 2 * Math.PI);
			ctx.stroke();
		});
	}
}

class PreviewLinePaneView implements IPrimitivePaneView {
	_source: PreviewLinePrimitive;
	_p1: ViewPoint = { x: null, y: null };
	_p2: ViewPoint = { x: null, y: null };

	constructor(source: PreviewLinePrimitive) {
		this._source = source;
	}

	update() {
		const series = this._source._series;
		const y1 = series.priceToCoordinate(this._source._p1.price);
		const y2 = series.priceToCoordinate(this._source._p2.price);
		const timeScale = this._source._chart.timeScale();
		const x1 = timeScale.timeToCoordinate(this._source._p1.time);
		const x2 = timeScale.timeToCoordinate(this._source._p2.time);
		this._p1 = { x: x1, y: y1 };
		this._p2 = { x: x2, y: y2 };
	}

	renderer() {
		return new PreviewLinePaneRenderer(
			this._p1,
			this._p2,
			this._source._options
		);
	}
}

interface Point {
	time: Time;
	price: number;
}

export interface PreviewLineOptions {
	lineColor: string;
	width: number;
}

const defaultOptions: PreviewLineOptions = {
	lineColor: 'rgba(59, 130, 246, 0.6)', // Blue with 60% opacity
	width: 2,
};

export class PreviewLinePrimitive implements ISeriesPrimitive<Time> {
	_chart: IChartApi;
	_series: ISeriesApi<SeriesType>;
	_p1: Point;
	_p2: Point;
	_paneViews: PreviewLinePaneView[];
	_options: PreviewLineOptions;
	_minPrice: number;
	_maxPrice: number;

	constructor(
		chart: IChartApi,
		series: ISeriesApi<SeriesType>,
		p1: Point,
		p2: Point,
		options?: Partial<PreviewLineOptions>
	) {
		this._chart = chart;
		this._series = series;
		this._p1 = p1;
		this._p2 = p2;
		this._minPrice = Math.min(this._p1.price, this._p2.price);
		this._maxPrice = Math.max(this._p1.price, this._p2.price);
		this._options = {
			...defaultOptions,
			...options,
		};
		this._paneViews = [new PreviewLinePaneView(this)];
	}

	updatePoints(p1: Point, p2: Point) {
		this._p1 = p1;
		this._p2 = p2;
		this._minPrice = Math.min(this._p1.price, this._p2.price);
		this._maxPrice = Math.max(this._p1.price, this._p2.price);
	}

	autoscaleInfo(startTimePoint: Logical, endTimePoint: Logical): AutoscaleInfo | null {
		const p1Index = this._pointIndex(this._p1);
		const p2Index = this._pointIndex(this._p2);
		if (p1Index === null || p2Index === null) return null;
		if (endTimePoint < p1Index || startTimePoint > p2Index) return null;
		return {
			priceRange: {
				minValue: this._minPrice,
				maxValue: this._maxPrice,
			},
		};
	}

	updateAllViews() {
		this._paneViews.forEach(pw => pw.update());
	}

	paneViews() {
		return this._paneViews;
	}

	_pointIndex(p: Point): number | null {
		const coordinate = this._chart
			.timeScale()
			.timeToCoordinate(p.time);
		if (coordinate === null) return null;
		const index = this._chart.timeScale().coordinateToLogical(coordinate);
		return index;
	}
}
