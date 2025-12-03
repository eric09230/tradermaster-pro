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
import { PendingOrder } from '../types';

interface ViewPoint {
	x: Coordinate | null;
	y: Coordinate | null;
}

class DraggablePendingOrderRenderer implements IPrimitivePaneRenderer {
	_price: number;
	_y: Coordinate | null;
	_order: PendingOrder;
	_options: DraggableOrderOptions;
	_hovering: boolean;

	constructor(price: number, y: Coordinate | null, order: PendingOrder, options: DraggableOrderOptions, hovering: boolean) {
		this._price = price;
		this._y = y;
		this._order = order;
		this._options = options;
		this._hovering = hovering;
	}

	draw(target: CanvasRenderingTarget2D) {
		target.useBitmapCoordinateSpace(scope => {
			if (this._y === null) return;

			const ctx = scope.context;
			const yScaled = Math.round(this._y * scope.verticalPixelRatio);
			const width = scope.bitmapSize.width;

			// Draw horizontal line (full width)
			const lineWidth = (this._hovering ? 3 : 2) * scope.verticalPixelRatio;
			ctx.lineWidth = lineWidth;
			ctx.strokeStyle = this._hovering ? this._options.hoverColor : this._options.lineColor;

			// Draw dashed line
			ctx.setLineDash([8 * scope.horizontalPixelRatio, 4 * scope.horizontalPixelRatio]);
			ctx.beginPath();
			ctx.moveTo(0, yScaled);
			ctx.lineTo(width, yScaled);
			ctx.stroke();
			ctx.setLineDash([]); // Reset dash

			// Draw label background and text on the left side
			const label = `${this._order.type} ${this._order.action} @ ${this._price.toFixed(2)}`;
			ctx.font = `${12 * scope.verticalPixelRatio}px Arial`;
			const textMetrics = ctx.measureText(label);
			const textWidth = textMetrics.width;
			const textHeight = 16 * scope.verticalPixelRatio;

			const padding = 6 * scope.horizontalPixelRatio;
			const labelX = 10 * scope.horizontalPixelRatio;
			const labelY = yScaled - textHeight - 4 * scope.verticalPixelRatio;

			// Close button dimensions
			const closeButtonSize = 16 * scope.horizontalPixelRatio;
			const closeButtonX = labelX + textWidth + padding * 2 + 4 * scope.horizontalPixelRatio;
			const closeButtonY = labelY;

			// Background
			ctx.fillStyle = this._hovering ? this._options.hoverColor : this._options.lineColor;
			ctx.fillRect(labelX, labelY, textWidth + padding * 2, textHeight + padding);

			// Text
			ctx.fillStyle = '#ffffff';
			ctx.textBaseline = 'top';
			ctx.fillText(label, labelX + padding, labelY + padding / 2);

			// Draw close button (X)
			ctx.fillStyle = this._hovering ? '#dc2626' : '#ef4444';
			ctx.fillRect(closeButtonX, closeButtonY, closeButtonSize, textHeight + padding);

			// Draw X icon
			ctx.strokeStyle = '#ffffff';
			ctx.lineWidth = 2 * scope.verticalPixelRatio;
			const xPadding = 4 * scope.horizontalPixelRatio;
			const xTop = closeButtonY + xPadding;
			const xBottom = closeButtonY + textHeight + padding - xPadding;
			const xLeft = closeButtonX + xPadding;
			const xRight = closeButtonX + closeButtonSize - xPadding;

			ctx.beginPath();
			ctx.moveTo(xLeft, xTop);
			ctx.lineTo(xRight, xBottom);
			ctx.stroke();

			ctx.beginPath();
			ctx.moveTo(xRight, xTop);
			ctx.lineTo(xLeft, xBottom);
			ctx.stroke();

			// Draw drag handle (small grip icon on the right side)
			const handleX = closeButtonX + closeButtonSize + 8 * scope.horizontalPixelRatio;
			const handleY = yScaled - textHeight / 2 - 4 * scope.verticalPixelRatio;
			const handleSize = 4 * scope.horizontalPixelRatio;

			ctx.fillStyle = '#ffffff';
			for (let i = 0; i < 3; i++) {
				ctx.fillRect(handleX, handleY + i * 4 * scope.verticalPixelRatio, handleSize, 2 * scope.verticalPixelRatio);
			}
		});
	}
}

class DraggablePendingOrderView implements IPrimitivePaneView {
	_source: DraggablePendingOrderPrimitive;
	_y: Coordinate | null = null;

	constructor(source: DraggablePendingOrderPrimitive) {
		this._source = source;
	}

	update() {
		const series = this._source._series;
		this._y = series.priceToCoordinate(this._source._price);
	}

	renderer() {
		return new DraggablePendingOrderRenderer(
			this._source._price,
			this._y,
			this._source._order,
			this._source._options,
			this._source._hovering
		);
	}
}

export interface DraggableOrderOptions {
	lineColor: string;
	hoverColor: string;
	width: number;
	hitTestThreshold: number; // pixels to detect mouse proximity
}

const defaultOptions: DraggableOrderOptions = {
	lineColor: '#f59e0b',
	hoverColor: '#fbbf24',
	width: 2,
	hitTestThreshold: 8,
};

export class DraggablePendingOrderPrimitive implements ISeriesPrimitive<Time> {
	_chart: IChartApi;
	_series: ISeriesApi<SeriesType>;
	_price: number;
	_order: PendingOrder;
	_paneViews: DraggablePendingOrderView[];
	_options: DraggableOrderOptions;
	_hovering: boolean = false;

	constructor(
		chart: IChartApi,
		series: ISeriesApi<SeriesType>,
		order: PendingOrder,
		options?: Partial<DraggableOrderOptions>
	) {
		this._chart = chart;
		this._series = series;
		this._price = order.price;
		this._order = order;
		this._options = {
			...defaultOptions,
			...options,
		};
		this._paneViews = [new DraggablePendingOrderView(this)];
	}

	updatePrice(newPrice: number) {
		this._price = newPrice;
		this._order.price = newPrice;
	}

	setHovering(hovering: boolean) {
		this._hovering = hovering;
	}

	// Check if a point (in screen coordinates) is near this line
	isNearLine(y: number): boolean {
		const priceY = this._series.priceToCoordinate(this._price);
		if (priceY === null) return false;
		return Math.abs(y - priceY) <= this._options.hitTestThreshold;
	}

	// Check if a click is on the close button
	isClickOnCloseButton(x: number, y: number): boolean {
		const priceY = this._series.priceToCoordinate(this._price);
		if (priceY === null) return false;

		// Calculate label dimensions (same as in renderer)
		const label = `${this._order.type} ${this._order.action} @ ${this._price.toFixed(2)}`;
		// Rough estimate of text width (12px font, ~7px per character)
		const textWidth = label.length * 7;
		const textHeight = 16;
		const padding = 6;

		const labelX = 10;
		const labelY = priceY - textHeight - 4;

		const closeButtonSize = 16;
		const closeButtonX = labelX + textWidth + padding * 2 + 4;
		const closeButtonY = labelY;

		// Check if click is within close button bounds
		return (
			x >= closeButtonX &&
			x <= closeButtonX + closeButtonSize &&
			y >= closeButtonY &&
			y <= closeButtonY + textHeight + padding
		);
	}

	getOrderId(): string {
		return this._order.id;
	}

	getPrice(): number {
		return this._price;
	}

	autoscaleInfo(startTimePoint: Logical, endTimePoint: Logical): AutoscaleInfo | null {
		return {
			priceRange: {
				minValue: this._price,
				maxValue: this._price,
			},
		};
	}

	updateAllViews() {
		this._paneViews.forEach(pw => pw.update());
	}

	paneViews() {
		return this._paneViews;
	}
}
