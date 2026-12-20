export interface ForecastPoint {
  dayIdx: number;
  date: string;
  price: number;
  upper?: number;
  lower?: number;
  isForecast: boolean;
}

export interface ForecastStats {
  slope: number;
  avgHistoric: number;
  direction: "up" | "down";
  expectedChange: string;
  peakPrice: number;
}

export interface CropMeta {
  base: number;
  volatility: number;
  trend: number;
}

export const CROPS_METADATA: Record<string, CropMeta> = {
  Tomato: { base: 24, volatility: 3.5, trend: 0.15 },
  Wheat: { base: 23.5, volatility: 0.8, trend: 0.04 },
  Onion: { base: 26, volatility: 2.2, trend: -0.05 },
  Potato: { base: 17, volatility: 1.1, trend: 0.08 },
  Rice: { base: 49, volatility: 1.5, trend: 0.06 },
};

export function formatSignedPercent(pct: number): string {
  const safe = Number.isFinite(pct) ? pct : 0;
  const rounded = parseFloat(safe.toFixed(1));
  if (rounded > 0) return `+${rounded.toFixed(1)}%`;
  if (rounded < 0) return `${rounded.toFixed(1)}%`;
  return "0.0%";
}

export function scaleChartX(
  idx: number,
  pointCount: number,
  svgWidth: number,
  paddingX: number
): number {
  const usableWidth = svgWidth - paddingX * 2;
  if (pointCount <= 1) return paddingX + usableWidth / 2;
  return paddingX + (idx / (pointCount - 1)) * usableWidth;
}

export function scaleChartY(
  price: number,
  minVal: number,
  maxVal: number,
  svgHeight: number,
  paddingY: number
): number {
  const usableHeight = svgHeight - paddingY * 2;
  const span = maxVal - minVal;
  if (!Number.isFinite(span) || span <= 0) return svgHeight - paddingY - usableHeight / 2;
  return svgHeight - paddingY - ((price - minVal) / span) * usableHeight;
}

export function buildForecastSeries(
  crop: string,
  rng: () => number = Math.random,
  now: Date = new Date()
): {
  historicalDays: ForecastPoint[];
  forecastDays: ForecastPoint[];
  stats: ForecastStats;
} {
  const meta = Object.hasOwn(CROPS_METADATA, crop)
    ? CROPS_METADATA[crop]
    : CROPS_METADATA.Tomato;
  const base = meta.base;
  const vol = meta.volatility;
  const slope = meta.trend;

  const historicalDays: ForecastPoint[] = [];
  let runningPrice = base - 30 * slope;

  for (let i = 30; i >= 1; i--) {
    const date = new Date(now);
    date.setDate(now.getDate() - i);

    const randomNoise = (rng() - 0.45) * vol;
    runningPrice = Math.max(8, runningPrice + slope + randomNoise);

    historicalDays.push({
      dayIdx: 30 - i,
      date: date.toLocaleDateString([], { month: "short", day: "numeric" }),
      price: parseFloat(runningPrice.toFixed(1)),
      isForecast: false,
    });
  }

  let sumX = 0;
  let sumY = 0;
  let sumXY = 0;
  let sumXX = 0;
  const N = historicalDays.length;
  historicalDays.forEach((d) => {
    sumX += d.dayIdx;
    sumY += d.price;
    sumXY += d.dayIdx * d.price;
    sumXX += d.dayIdx * d.dayIdx;
  });

  const denom = N * sumXX - sumX * sumX;
  const m = denom === 0 ? 0 : (N * sumXY - sumX * sumY) / denom;
  const c = (sumY - m * sumX) / N;

  const forecastDays: ForecastPoint[] = [];
  for (let i = 1; i <= 7; i++) {
    const date = new Date(now);
    date.setDate(now.getDate() + i);

    const predictedIdx = 29 + i;
    const predictedPrice = parseFloat(Math.max(10, m * predictedIdx + c).toFixed(1));

    const stError = vol * 0.45;
    const confidenceWidth = parseFloat((stError * Math.sqrt(i) * 1.5).toFixed(1));
    const upper = parseFloat((predictedPrice + confidenceWidth).toFixed(1));
    const lower = parseFloat(Math.max(5, predictedPrice - confidenceWidth).toFixed(1));

    forecastDays.push({
      dayIdx: predictedIdx,
      date: date.toLocaleDateString([], { month: "short", day: "numeric" }),
      price: predictedPrice,
      upper,
      lower,
      isForecast: true,
    });
  }

  const avgHist = parseFloat((sumY / N).toFixed(1));
  const lastHistPrice = historicalDays[historicalDays.length - 1].price;
  const rawPct =
    lastHistPrice > 0
      ? ((forecastDays[6].price - lastHistPrice) / lastHistPrice) * 100
      : 0;

  return {
    historicalDays,
    forecastDays,
    stats: {
      slope: parseFloat(m.toFixed(3)),
      avgHistoric: avgHist,
      direction: rawPct >= 0 ? "up" : "down",
      expectedChange: formatSignedPercent(rawPct),
      peakPrice: parseFloat(
        Math.max(
          ...historicalDays.map((d) => d.price),
          ...forecastDays.map((d) => d.upper ?? d.price)
        ).toFixed(1)
      ),
    },
  };
}
