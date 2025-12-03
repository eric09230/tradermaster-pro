// 根據價格大小，動態決定需要幾位小數
export const getPricePrecision = (price: number): number => {
  if (!price && price !== 0) return 2;
  const absPrice = Math.abs(price);

  if (absPrice === 0) return 2;
  if (absPrice < 0.000001) return 8; // 例如 0.00000012
  if (absPrice < 0.001) return 7;    // 例如 0.0001234
  if (absPrice < 1) return 4;        // 例如 0.5432
  if (absPrice < 10) return 3;       // 例如 5.123 (可選，有些美股低價股習慣3位)
  return 2;                          // 正常股價
};

// 計算最小跳動單位 (給圖表用的)
export const getMinMove = (price: number): number => {
  const precision = getPricePrecision(price);
  return 1 / Math.pow(10, precision);
};

// 通用的格式化顯示函數
export const formatPrice = (price: number): string => {
  if (price === undefined || price === null || isNaN(price)) return '0.00';
  return price.toFixed(getPricePrecision(price));
};
