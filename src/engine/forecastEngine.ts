import type { ModelId } from '../data/paperData';

export interface PriceRow {
  date: string;
  adjClose: number;
  close: number;
  high: number;
  low: number;
  open: number;
  volume: number;
}

export interface ForecastPoint {
  index: number;
  date: string;
  open: number;
  high: number;
  low: number;
  originPrice: number;
  targetDate: string;
  actualPrice: number;
  drawdown20: number;
  isStress: boolean;
  forecasts: Record<ModelId, number>;
  errors: Record<ModelId, number>;
  apePct: Record<ModelId, number>;
  directionMatch: Record<Exclude<ModelId, 'Persistence'>, 'correct' | 'wrong' | 'excluded'>;
}

export interface HorizonFanStep {
  h: number;
  targetDate: string | null;
  actual: number | null;
  forecasts: Record<ModelId, number>;
  bands: {
    p50Low: number;
    p50High: number;
    p80Low: number;
    p80High: number;
    p95Low: number;
    p95High: number;
  };
}

export interface ModelAggregateMetrics {
  model: ModelId;
  count: number;
  mae: number;
  rmse: number;
  mape: number;
  relativeMaeSkillPct: number;
  balancedDirectionalAccPct: number | null;
  wrongDirectionUnder2Pct: { wrong: number; eligible: number; pct: number } | null;
}

export interface EvaluationResult {
  sourceLabel: string;
  horizon: number;
  rowCount: number;
  points: ForecastPoint[];
  metrics: ModelAggregateMetrics[];
  stressCount: number;
  validationChecks: {
    missingValues: boolean;
    uniqueDates: boolean;
    positiveAdjClose: boolean;
    highGeLow: boolean;
    nonNegativeVolume: boolean;
  };
}

export type EvaluationWindowId =
  | 'test-2025-2026'
  | 'matched-ext'
  | 'decline-2026'
  | 'final-65'
  | 'full-span';

export const EVALUATION_WINDOWS: Record<
  EvaluationWindowId,
  { label: string; description: string }
> = {
  'test-2025-2026': {
    label: 'Original Test (2025 to Oct 2026)',
    description: 'Target dates 2025-01-02 to 2026-10-30 (434 one-session targets per bank).',
  },
  'matched-ext': {
    label: 'Matched Extension (415 origins)',
    description: 'Common origins 2024-12-30 to 2026-10-02 shared across 1, 5, and 20-session horizons.',
  },
  'decline-2026': {
    label: '2026 Decline (Jan to Oct 2026)',
    description: 'Target dates in calendar year 2026 through 2026-10-30.',
  },
  'final-65': {
    label: 'Final 65 Test Sessions (Fig. 3)',
    description: 'Final 65 trading targets showing turning-point lag across moving averages and LR60.',
  },
  'full-span': {
    label: 'Full Span (Mar 2022 to Oct 2026)',
    description: 'All out-of-sample origins following the initial 60-session rolling window warmup.',
  },
};

function mean(values: number[]): number {
  let sum = 0;
  for (let i = 0; i < values.length; i += 1) {
    sum += values[i];
  }
  return sum / values.length;
}

export function forecastLR60(window60: number[], horizon: number): number {
  const n = 60;
  // Time indices 0..59 have fixed mean 29.5 and fixed sum of squared deviations 17995.
  const xMean = 29.5;
  const sxx = 17995;
  let ySum = 0;
  let sxy = 0;
  for (let i = 0; i < n; i += 1) {
    ySum += window60[i];
  }
  const yMean = ySum / n;
  for (let i = 0; i < n; i += 1) {
    sxy += (i - xMean) * (window60[i] - yMean);
  }
  const slope = sxy / sxx;
  const intercept = yMean - slope * xMean;
  return intercept + slope * (59 + horizon);
}

export function evaluateSeries(
  rows: PriceRow[],
  horizon: number,
  sourceLabel: string,
  windowId: EvaluationWindowId = 'full-span',
  validationChecks: EvaluationResult['validationChecks'] = {
    missingValues: true,
    uniqueDates: true,
    positiveAdjClose: true,
    highGeLow: true,
    nonNegativeVolume: true,
  }
): EvaluationResult {
  const minRequired = 60 + horizon;
  if (rows.length < minRequired) {
    throw new Error(
      `Need at least ${minRequired} valid sessions for a 60-day rolling window and horizon h=${horizon}, got ${rows.length}.`
    );
  }

  const allPoints: ForecastPoint[] = [];

  for (let t = 59; t + horizon < rows.length; t += 1) {
    const pt = rows[t].adjClose;
    const pPrev59 = rows[t - 59].adjClose;
    const actual = rows[t + horizon].adjClose;

    const last20 = rows.slice(t - 19, t + 1).map((r) => r.adjClose);
    const last50 = rows.slice(t - 49, t + 1).map((r) => r.adjClose);
    const last60 = rows.slice(t - 59, t + 1).map((r) => r.adjClose);

    const max20 = Math.max(...last20);
    const drawdown20 = pt / max20 - 1;
    const isStress = drawdown20 <= -0.1;

    const forecasts: Record<ModelId, number> = {
      Persistence: pt,
      Drift60: pt + horizon * ((pt - pPrev59) / 59),
      MA20: mean(last20),
      MA50: mean(last50),
      LR60: forecastLR60(last60, horizon),
    };

    const errors: Record<ModelId, number> = {
      Persistence: actual - forecasts.Persistence,
      Drift60: actual - forecasts.Drift60,
      MA20: actual - forecasts.MA20,
      MA50: actual - forecasts.MA50,
      LR60: actual - forecasts.LR60,
    };

    const apePct: Record<ModelId, number> = {
      Persistence: (100 * Math.abs(errors.Persistence)) / actual,
      Drift60: (100 * Math.abs(errors.Drift60)) / actual,
      MA20: (100 * Math.abs(errors.MA20)) / actual,
      MA50: (100 * Math.abs(errors.MA50)) / actual,
      LR60: (100 * Math.abs(errors.LR60)) / actual,
    };

    const actualDelta = actual - pt;
    const classifyDir = (pred: number): 'correct' | 'wrong' | 'excluded' => {
      if (actualDelta === 0) return 'excluded';
      const predDelta = pred - pt;
      if (predDelta === 0) return 'wrong';
      return Math.sign(predDelta) === Math.sign(actualDelta) ? 'correct' : 'wrong';
    };

    allPoints.push({
      index: t,
      date: rows[t].date,
      open: rows[t].open,
      high: rows[t].high,
      low: rows[t].low,
      originPrice: pt,
      targetDate: rows[t + horizon].date,
      actualPrice: actual,
      drawdown20,
      isStress,
      forecasts,
      errors,
      apePct,
      directionMatch: {
        Drift60: classifyDir(forecasts.Drift60),
        MA20: classifyDir(forecasts.MA20),
        MA50: classifyDir(forecasts.MA50),
        LR60: classifyDir(forecasts.LR60),
      },
    });
  }

  let points = allPoints;
  if (windowId === 'test-2025-2026') {
    const filtered = allPoints.filter((p) => p.targetDate >= '2025-01-01');
    if (filtered.length > 0) points = filtered;
  } else if (windowId === 'matched-ext') {
    const filtered = allPoints.filter(
      (p) => p.date >= '2024-12-30' && p.date <= '2026-10-02'
    );
    if (filtered.length > 0) points = filtered;
  } else if (windowId === 'decline-2026') {
    const filtered = allPoints.filter((p) => p.targetDate >= '2026-01-01');
    if (filtered.length > 0) points = filtered;
  } else if (windowId === 'final-65') {
    points = allPoints.slice(-65);
  }

  const stressCount = points.filter((p) => p.isStress).length;
  const persistenceMae = mean(points.map((p) => Math.abs(p.errors.Persistence)));
  const modelOrder: ModelId[] = ['Persistence', 'Drift60', 'MA20', 'MA50', 'LR60'];

  const metrics: ModelAggregateMetrics[] = modelOrder.map((model) => {
    const absErrors = points.map((p) => Math.abs(p.errors[model]));
    const sqErrors = points.map((p) => p.errors[model] * p.errors[model]);
    const apes = points.map((p) => p.apePct[model]);

    const mae = mean(absErrors);
    const rmse = Math.sqrt(mean(sqErrors));
    const mape = mean(apes);
    const relativeMaeSkillPct =
      model === 'Persistence' || persistenceMae === 0 ? 0 : 100 * (1 - mae / persistenceMae);

    let balancedDirectionalAccPct: number | null = null;
    let wrongDirectionUnder2Pct: { wrong: number; eligible: number; pct: number } | null = null;

    if (model !== 'Persistence') {
      let upTotal = 0;
      let upCorrect = 0;
      let downTotal = 0;
      let downCorrect = 0;
      let closeEligible = 0;
      let closeWrong = 0;

      for (const p of points) {
        const actDelta = p.actualPrice - p.originPrice;
        const predDelta = p.forecasts[model] - p.originPrice;
        if (actDelta > 0) {
          upTotal += 1;
          if (predDelta > 0) upCorrect += 1;
        } else if (actDelta < 0) {
          downTotal += 1;
          if (predDelta < 0) downCorrect += 1;
        }

        if (actDelta !== 0 && predDelta !== 0 && p.apePct[model] <= 2) {
          closeEligible += 1;
          if (Math.sign(predDelta) !== Math.sign(actDelta)) {
            closeWrong += 1;
          }
        }
      }

      const upRate = upTotal > 0 ? upCorrect / upTotal : 0;
      const downRate = downTotal > 0 ? downCorrect / downTotal : 0;
      const rates: number[] = [];
      if (upTotal > 0) rates.push(upRate);
      if (downTotal > 0) rates.push(downRate);
      balancedDirectionalAccPct = rates.length > 0 ? 100 * mean(rates) : null;

      wrongDirectionUnder2Pct = {
        wrong: closeWrong,
        eligible: closeEligible,
        pct: closeEligible > 0 ? (100 * closeWrong) / closeEligible : 0,
      };
    }

    return {
      model,
      count: points.length,
      mae,
      rmse,
      mape,
      relativeMaeSkillPct,
      balancedDirectionalAccPct,
      wrongDirectionUnder2Pct,
    };
  });

  return {
    sourceLabel,
    horizon,
    rowCount: rows.length,
    points,
    metrics,
    stressCount,
    validationChecks,
  };
}

export function parseYahooCsv(csvText: string): {
  rows: PriceRow[];
  checks: EvaluationResult['validationChecks'];
} {
  const lines = csvText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l.length > 0);

  if (lines.length < 2) {
    throw new Error('CSV file must include a header row and price records.');
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idx = {
    date: headers.indexOf('date'),
    adjClose: headers.indexOf('adj close'),
    close: headers.indexOf('close'),
    high: headers.indexOf('high'),
    low: headers.indexOf('low'),
    open: headers.indexOf('open'),
    volume: headers.indexOf('volume'),
  };

  if (idx.date === -1 || (idx.adjClose === -1 && idx.close === -1)) {
    throw new Error(
      'Missing required columns. Expected Yahoo Finance headers: Date, Adj Close (or Close), High, Low, Open, Volume.'
    );
  }

  const seenDates = new Set<string>();
  const rows: PriceRow[] = [];
  let missingValues = true;
  let uniqueDates = true;
  let positiveAdjClose = true;
  let highGeLow = true;
  let nonNegativeVolume = true;

  for (let i = 1; i < lines.length; i += 1) {
    const cols = lines[i].split(',').map((c) => c.trim());
    const date = cols[idx.date];
    const rawAdj = cols[idx.adjClose !== -1 ? idx.adjClose : idx.close];
    const adjClose = Number(rawAdj);
    const close = idx.close !== -1 ? Number(cols[idx.close]) : adjClose;
    const high = idx.high !== -1 ? Number(cols[idx.high]) : adjClose;
    const low = idx.low !== -1 ? Number(cols[idx.low]) : adjClose;
    const open = idx.open !== -1 ? Number(cols[idx.open]) : adjClose;
    const volume = idx.volume !== -1 ? Number(cols[idx.volume]) : 0;

    if (!date || Number.isNaN(adjClose) || Number.isNaN(close) || Number.isNaN(high) || Number.isNaN(low)) {
      missingValues = false;
      throw new Error(`Row ${i + 1} contains missing or non-numeric price values.`);
    }
    if (seenDates.has(date)) {
      uniqueDates = false;
      throw new Error(`Duplicate date detected at row ${i + 1}: ${date}.`);
    }
    seenDates.add(date);

    if (adjClose <= 0) {
      positiveAdjClose = false;
      throw new Error(`Non-positive Adj Close at ${date}: ${adjClose}.`);
    }
    if (high < low) {
      highGeLow = false;
      throw new Error(`High (${high}) is below Low (${low}) at ${date}.`);
    }
    if (Number.isNaN(volume) || volume < 0) {
      nonNegativeVolume = false;
      throw new Error(`Invalid or negative Volume at ${date}.`);
    }

    rows.push({ date, adjClose, close, high, low, open, volume });
  }

  rows.sort((a, b) => a.date.localeCompare(b.date));

  return {
    rows,
    checks: {
      missingValues,
      uniqueDates,
      positiveAdjClose,
      highGeLow,
      nonNegativeVolume,
    },
  };
}

function quantile(sorted: number[], q: number): number {
  if (sorted.length === 0) return 0;
  const pos = (sorted.length - 1) * q;
  const base = Math.floor(pos);
  const rest = pos - base;
  if (sorted[base + 1] !== undefined) {
    return sorted[base] + rest * (sorted[base + 1] - sorted[base]);
  }
  return sorted[base];
}

export function computeLR60Segment(
  rows: PriceRow[],
  originIdx: number,
  horizon: number
): { startVal: number; originVal: number; targetVal: number } | null {
  if (originIdx < 59 || originIdx >= rows.length) return null;
  const w60 = rows.slice(originIdx - 59, originIdx + 1).map((r) => r.adjClose);
  const xMean = 29.5;
  const sxx = 17995;
  const yMean = mean(w60);
  let sxy = 0;
  for (let i = 0; i < 60; i += 1) {
    sxy += (i - xMean) * (w60[i] - yMean);
  }
  const slope = sxy / sxx;
  const intercept = yMean - slope * xMean;
  return {
    startVal: intercept,
    originVal: intercept + slope * 59,
    targetVal: intercept + slope * (59 + horizon),
  };
}

export function computeHorizonFan(
  rows: PriceRow[],
  originIdx: number,
  maxH = 20,
  bandAnchorModel: ModelId = 'Persistence'
): HorizonFanStep[] {
  if (originIdx < 59 || originIdx >= rows.length) return [];

  const pt = rows[originIdx].adjClose;
  const pPrev59 = rows[originIdx - 59].adjClose;
  const ma20Val = mean(rows.slice(originIdx - 19, originIdx + 1).map((r) => r.adjClose));
  const ma50Val = mean(rows.slice(originIdx - 49, originIdx + 1).map((r) => r.adjClose));
  const last60 = rows.slice(originIdx - 59, originIdx + 1).map((r) => r.adjClose);

  const steps: HorizonFanStep[] = [];

  for (let h = 0; h <= maxH; h += 1) {
    const forecasts: Record<ModelId, number> = {
      Persistence: pt,
      Drift60: pt + h * ((pt - pPrev59) / 59),
      MA20: ma20Val,
      MA50: ma50Val,
      LR60: forecastLR60(last60, h),
    };

    const anchorCenter = forecasts[bandAnchorModel];
    let p50Low = anchorCenter;
    let p50High = anchorCenter;
    let p80Low = anchorCenter;
    let p80High = anchorCenter;
    let p95Low = anchorCenter;
    let p95High = anchorCenter;

    if (h > 0) {
      // Collect prior residuals (actual - forecast) up to originIdx so the fan uses no future data.
      const residuals: number[] = [];
      for (let k = 59; k + h <= originIdx; k += 1) {
        const kPt = rows[k].adjClose;
        const kActual = rows[k + h].adjClose;
        let kPred = kPt;
        if (bandAnchorModel === 'Drift60') {
          kPred = kPt + h * ((kPt - rows[k - 59].adjClose) / 59);
        } else if (bandAnchorModel === 'MA20') {
          kPred = mean(rows.slice(k - 19, k + 1).map((r) => r.adjClose));
        } else if (bandAnchorModel === 'MA50') {
          kPred = mean(rows.slice(k - 49, k + 1).map((r) => r.adjClose));
        } else if (bandAnchorModel === 'LR60') {
          kPred = forecastLR60(
            rows.slice(k - 59, k + 1).map((r) => r.adjClose),
            h
          );
        }
        residuals.push(kActual - kPred);
      }

      if (residuals.length >= 6) {
        residuals.sort((a, b) => a - b);
        p50Low = anchorCenter + quantile(residuals, 0.25);
        p50High = anchorCenter + quantile(residuals, 0.75);
        p80Low = anchorCenter + quantile(residuals, 0.1);
        p80High = anchorCenter + quantile(residuals, 0.9);
        p95Low = anchorCenter + quantile(residuals, 0.025);
        p95High = anchorCenter + quantile(residuals, 0.975);
      } else {
        const fallbackScale = pt * 0.015 * Math.sqrt(h);
        p50Low = anchorCenter - fallbackScale * 0.67;
        p50High = anchorCenter + fallbackScale * 0.67;
        p80Low = anchorCenter - fallbackScale * 1.28;
        p80High = anchorCenter + fallbackScale * 1.28;
        p95Low = anchorCenter - fallbackScale * 1.96;
        p95High = anchorCenter + fallbackScale * 1.96;
      }
    }

    const futureIdx = originIdx + h;
    steps.push({
      h,
      targetDate: futureIdx < rows.length ? rows[futureIdx].date : null,
      actual: futureIdx < rows.length ? rows[futureIdx].adjClose : null,
      forecasts,
      bands: { p50Low, p50High, p80Low, p80High, p95Low, p95High },
    });
  }

  return steps;
}
