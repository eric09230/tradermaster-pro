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

class PriceRangePaneRenderer implements IPrimitivePaneRenderer {
	_p1: ViewPoint;
	_p2: ViewPoint;
	_priceChange: number;
	_percentChange: number;
	_options: PriceRangeOptions;

	constructor(p1: ViewPoint, p2: ViewPoint, priceChange: number, percentChange: number, options: PriceRangeOptions) {
		this._p1 = p1;
		this._p2 = p2;
		this._priceChange = priceChange;
		this._percentChange = percentChange;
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

			// Draw dashed line
			ctx.lineWidth = this._options.width * scope.verticalPixelRatio;
			ctx.strokeStyle = this._options.lineColor;
			ctx.setLineDash([5 * scope.horizontalPixelRatio, 5 * scope.horizontalPixelRatio]);
			ctx.beginPath();
			ctx.moveTo(x1Scaled, y1Scaled);
			ctx.lineTo(x2Scaled, y2Scaled);
			ctx.stroke();
			ctx.setLineDash([]);

			// Draw endpoint circles
			const radius = 4 * scope.horizontalPixelRatio;
			ctx.fillStyle = this._options.lineColor;
			ctx.beginPath();
			ctx.arc(x1Scaled, y1Scaled, radius, 0, 2 * Math.PI);
			ctx.fill();
			ctx.beginPath();
			ctx.arc(x2Scaled, y2Scaled, radius, 0, 2 * Math.PI);
			ctx.fill();

			// Draw label with price change
			const midX = (x1Scaled + x2Scaled) / 2;
			const midY = (y1Scaled + y2Scaled) / 2;

			const labelText = `${this._priceChange >= 0 ? '+' : ''}${this._priceChange.toFixed(2)} (${this._percentChange >= 0 ? '+' : ''}${this._percentChange.toFixed(2)}%)`;

			ctx.font = `${13 * scope.verticalPixelRatio}px Arial`;
			const textWidth = ctx.measureText(labelText).width;
			const padding = 6 * scope.horizontalPixelRatio;

			// Draw background
			ctx.fillStyle = 'rgba(0, 0, 0, 0.8)';
			ctx.beginPath();
			ctx.roundRect(
				midX + 10 * scope.horizontalPixelRatio,
				midY - 14 * scope.verticalPixelRatio,
				textWidth + padding * 2,
				20 * scope.verticalPixelRatio,
				4 * scope.horizontalPixelRatio
			);
			ctx.fill();

			// Draw text
			ctx.fillStyle = this._priceChange >= 0 ? '#10b981' : '#ef4444';
			ctx.fillText(
				labelText,
				midX + 10 * scope.horizontalPixelRatio + padding,
				midY
			);
		});
	}
}

class PriceRangePaneView implements IPrimitivePaneView {
	_source: PriceRangePrimitive;
	_p1: ViewPoint = { x: null, y: null };
	_p2: ViewPoint = { x: null, y: null };

	constructor(source: PriceRangePrimitive) {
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
		const priceChange = this._source._p2.price - this._source._p1.price;
		const percentChange = (priceChange / this._source._p1.price) * 100;

		return new PriceRangePaneRenderer(
			this._p1,
			this._p2,
			priceChange,
			percentChange,
			this._source._options
		);
	}
}

interface Point {
	time: Time;
	price: number;
}

export interface PriceRangeOptions {
	lineColor: string;
	width: number;
}

const defaultOptions: PriceRangeOptions = {
	lineColor: '#10b981',
	width: 2,
};

export class PriceRangePrimitive implements ISeriesPrimitive<Time> {
	_chart: IChartApi;
	_series: ISeriesApi<SeriesType>;
	_p1: Point;
	_p2: Point;
	_paneViews: PriceRangePaneView[];
	_options: PriceRangeOptions;
	_minPrice: number;
	_maxPrice: number;

	constructor(
		chart: IChartApi,
		series: ISeriesApi<SeriesType>,
		p1: Point,
		p2: Point,
		options?: Partial<PriceRangeOptions>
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
		this._paneViews = [new PriceRangePaneView(this)];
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
