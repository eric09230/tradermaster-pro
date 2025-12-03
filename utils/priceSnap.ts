import { OhlcData } from '../types';
import { Coordinate, ISeriesApi } from 'lightweight-charts';

interface SnapResult {
  price: number;
  snappedTo: 'high' | 'low' | 'open' | 'close' | null;
}

/**
 * Finds the closest OHLC price to the given mouse Y coordinate
 * @param mouseY - Mouse Y coordinate on the chart
 * @param candle - OHLC candle data
 * @param series - Chart series API for coordinate conversion
 * @param threshold - Maximum distance in pixels to trigger snap
 * @returns Snapped price and which price it snapped to
 */
export function snapToOHLC(
  mouseY: number,
  candle: OhlcData,
  series: ISeriesApi<any>,
  threshold: number = 20
): SnapResult {
  const prices = [
    { type: 'high' as const, value: candle.high },
    { type: 'low' as const, value: candle.low },
    { type: 'open' as const, value: candle.open },
    { type: 'close' as const, value: candle.close }
  ];

  // Convert each OHLC price to Y coordinate
  const pricesWithCoords = prices.map(p => {
    const coord = series.priceToCoordinate(p.value);
    return {
      type: p.type,
      value: p.value,
      coord: coord as Coordinate,
      distance: coord !== null ? Math.abs((coord as number) - mouseY) : Infinity
    };
  }).filter(p => p.coord !== null);

  // Sort by distance
  pricesWithCoords.sort((a, b) => a.distance - b.distance);

  const closest = pricesWithCoords[0];

  // Only snap if within threshold
  if (closest && closest.distance <= threshold) {
    return {
      price: closest.value,
      snappedTo: closest.type
    };
  }

  // No snap - use original price from coordinate
  const originalPrice = series.coordinateToPrice(mouseY as Coordinate);
  return {
    price: originalPrice !== null ? originalPrice : candle.close,
    snappedTo: null
  };
}
