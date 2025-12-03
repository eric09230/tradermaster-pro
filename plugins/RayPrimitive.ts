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

class RayPaneRenderer implements IPrimitivePaneRenderer {
	_p1: ViewPoint;
	_p2: ViewPoint;
	_options: RayOptions;

	constructor(p1: ViewPoint, p2: ViewPoint, options: RayOptions) {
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

			// Calculate direction and extend to edge
			const dx = x2Scaled - x1Scaled;
			const dy = y2Scaled - y1Scaled;
			const length = Math.sqrt(dx * dx + dy * dy);

			if (length === 0) return;

			const normalizedDx = dx / length;
			const normalizedDy = dy / length;

			// Extend to 10000 pixels (well beyond chart bounds)
			const extendedX = x1Scaled + normalizedDx * 10000 * scope.horizontalPixelRatio;
			const extendedY = y1Scaled + normalizedDy * 10000 * scope.verticalPixelRatio;

			ctx.lineWidth = this._options.width * scope.verticalPixelRatio;
			ctx.strokeStyle = this._options.lineColor;
			ctx.beginPath();
			ctx.moveTo(x1Scaled, y1Scaled);
			ctx.lineTo(extendedX, extendedY);
			ctx.stroke();

			// Draw start point circle
			const radius = 4 * scope.horizontalPixelRatio;
			ctx.fillStyle = this._options.lineColor;
			ctx.beginPath();
			ctx.arc(x1Scaled, y1Scaled, radius, 0, 2 * Math.PI);
			ctx.fill();
		});
	}
}

class RayPaneView implements IPrimitivePaneView {
	_source: RayPrimitive;
	_p1: ViewPoint = { x: null, y: null };
	_p2: ViewPoint = { x: null, y: null };

	constructor(source: RayPrimitive) {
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
		return new RayPaneRenderer(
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

export interface RayOptions {
	lineColor: string;
	width: number;
}

const defaultOptions: RayOptions = {
	lineColor: '#3b82f6',
	width: 2,
};

export class RayPrimitive implements ISeriesPrimitive<Time> {
	_chart: IChartApi;
	_series: ISeriesApi<SeriesType>;
	_p1: Point;
	_p2: Point;
	_paneViews: RayPaneView[];
	_options: RayOptions;
	_minPrice: number;
	_maxPrice: number;

	constructor(
		chart: IChartApi,
		series: ISeriesApi<SeriesType>,
		p1: Point,
		p2: Point,
		options?: Partial<RayOptions>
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
		this._paneViews = [new RayPaneView(this)];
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
