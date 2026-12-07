import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import historicalMarketData from '../data/historicalMarketData.json';
import type { ModelId, StockTicker } from '../data/paperData';
import {
  computeHorizonFan,
  computeLR60Segment,
  evaluateSeries,
  EVALUATION_WINDOWS,
  parseYahooCsv,
  type EvaluationResult,
  type EvaluationWindowId,
  type PriceRow,
} from '../engine/forecastEngine';
import { Glass3DCard } from './Glass3DCard';

gsap.registerPlugin(ScrollTrigger);

const MARKET_DATA = historicalMarketData as Record<StockTicker, PriceRow[]>;

const PLAIN_MODEL_NAMES: Record<ModelId, string> = {
  Persistence: "Today's Price (Baseline)",
  Drift60: '60-Day Pace',
  MA20: '20-Day Average',
  MA50: '50-Day Average',
  LR60: '60-Day Trend Line',
};

const MODEL_COLORS: Record<ModelId | 'Actual', string> = {
  Actual: '#f3f5f7',
  Persistence: '#10b981',
  Drift60: '#94a3b8',
  MA20: '#e5b84b',
  MA50: '#ef4444',
  LR60: '#f87171',
};

interface InteractiveModelLabProps {
  externalModeSignal: number;
}

export function InteractiveModelLab({ externalModeSignal }: InteractiveModelLabProps) {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [sourceMode, setSourceMode] = useState<'idx' | 'csv'>('idx');
  const [selectedStock, setSelectedStock] = useState<StockTicker>('BBCA');
  const [windowId, setWindowId] = useState<EvaluationWindowId>('final-65');
  const [horizon, setHorizon] = useState<1 | 5 | 20>(1);
  const [fanAnchorModel, setFanAnchorModel] = useState<ModelId>('Persistence');
  const [errorFocusModel, setErrorFocusModel] = useState<Exclude<ModelId, 'Persistence'>>('LR60');
  const [hoveredFanH, setHoveredFanH] = useState<number | null>(null);

  const [visibleModels, setVisibleModels] = useState<Record<ModelId, boolean>>({
    Persistence: true,
    Drift60: false,
    MA20: true,
    MA50: true,
    LR60: true,
  });

  const [csvState, setCsvState] = useState<{
    status: 'empty' | 'loading' | 'ready' | 'error';
    fileName: string;
    rows: PriceRow[];
    checks?: EvaluationResult['validationChecks'];
    errorMsg?: string;
  }>({
    status: 'empty',
    fileName: '',
    rows: [],
  });

  const [selectedIdx, setSelectedIdx] = useState<number | null>(null);
  const [isStepping, setIsStepping] = useState(false);

  useEffect(() => {
    if (externalModeSignal > 0) {
      setSourceMode('csv');
    }
  }, [externalModeSignal]);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('.sv-lab-shell', {
        y: 22,
        opacity: 0,
        duration: 0.65,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 82%',
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const activeRows = useMemo(() => {
    if (sourceMode === 'idx') {
      return MARKET_DATA[selectedStock];
    }
    return csvState.status === 'ready' ? csvState.rows : [];
  }, [sourceMode, selectedStock, csvState]);

  const activeEval: EvaluationResult | null = useMemo(() => {
    if (activeRows.length === 0) return null;
    if (sourceMode === 'idx') {
      return evaluateSeries(
        activeRows,
        horizon,
        `${selectedStock}.JK (2022–2026)`,
        windowId
      );
    }
    try {
      return evaluateSeries(activeRows, horizon, csvState.fileName, 'full-span', csvState.checks);
    } catch {
      return null;
    }
  }, [activeRows, sourceMode, selectedStock, windowId, horizon, csvState]);

  const points = activeEval?.points ?? [];
  const activePointIndex =
    selectedIdx !== null && selectedIdx < points.length
      ? selectedIdx
      : Math.max(0, Math.floor(points.length * 0.72));
  const inspected = points[activePointIndex] ?? null;

  const lrSegment = useMemo(() => {
    if (!inspected || activeRows.length === 0) return null;
    return computeLR60Segment(activeRows, inspected.index, horizon);
  }, [activeRows, inspected, horizon]);

  const fanSteps = useMemo(() => {
    if (!inspected || activeRows.length === 0) return [];
    return computeHorizonFan(activeRows, inspected.index, 20, fanAnchorModel);
  }, [activeRows, inspected, fanAnchorModel]);

  useEffect(() => {
    if (!isStepping || points.length === 0) return;
    const timer = window.setInterval(() => {
      setSelectedIdx((prev) => {
        const current = prev === null ? 0 : prev;
        return current + 1 >= points.length ? 0 : current + 1;
      });
    }, 450);
    return () => window.clearInterval(timer);
  }, [isStepping, points.length]);

  const handleFileUpload = async (file: File | undefined) => {
    if (!file) return;
    setIsStepping(false);
    setCsvState({ status: 'loading', fileName: file.name, rows: [] });

    try {
      const text = await file.text();
      const parsed = parseYahooCsv(text);
      evaluateSeries(parsed.rows, horizon, file.name, 'full-span', parsed.checks);
      setCsvState({
        status: 'ready',
        fileName: file.name,
        rows: parsed.rows,
        checks: parsed.checks,
      });
      setSelectedIdx(Math.max(0, parsed.rows.length - 85));
    } catch (err) {
      setCsvState({
        status: 'error',
        fileName: file.name,
        rows: [],
        errorMsg: err instanceof Error ? err.message : 'Unable to parse CSV file.',
      });
    }
  };

  const toggleModel = (model: ModelId) => {
    setVisibleModels((prev) => ({ ...prev, [model]: !prev[model] }));
  };

  const chartGeom = useMemo(() => {
    if (points.length === 0) return null;
    const width = 880;
    const priceHeight = 272;
    const ddTop = 290;
    const ddHeight = 64;
    const totalHeight = 372;
    const padL = 62;
    const padR = 20;
    const padT = 22;

    const allValues: number[] = [];
    for (const p of points) {
      allValues.push(p.high, p.low, p.actualPrice);
      (Object.keys(visibleModels) as ModelId[]).forEach((m) => {
        if (visibleModels[m]) allValues.push(p.forecasts[m]);
      });
    }
    if (lrSegment) {
      allValues.push(lrSegment.startVal, lrSegment.targetVal);
    }

    const minVal = Math.min(...allValues);
    const maxVal = Math.max(...allValues);
    const span = Math.max(1, maxVal - minVal);
    const yMin = minVal - span * 0.08;
    const yMax = maxVal + span * 0.08;

    const toX = (i: number) =>
      padL + (i / Math.max(1, points.length - 1)) * (width - padL - padR);
    const toY = (v: number) =>
      padT + (1 - (v - yMin) / (yMax - yMin)) * (priceHeight - padT - 14);

    const minDd = Math.min(-0.14, ...points.map((p) => p.drawdown20));
    const toDdY = (dd: number) => ddTop + (dd / minDd) * ddHeight;

    const buildPath = (getter: (p: (typeof points)[number]) => number) =>
      points
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(getter(p)).toFixed(1)}`)
        .join(' ');

    const actualFillPath = [
      `M ${toX(0).toFixed(1)} ${priceHeight - 14}`,
      ...points.map((p, i) => `L ${toX(i).toFixed(1)} ${toY(p.actualPrice).toFixed(1)}`),
      `L ${toX(points.length - 1).toFixed(1)} ${priceHeight - 14}`,
      'Z',
    ].join(' ');

    const ddAreaPath = [
      `M ${toX(0).toFixed(1)} ${ddTop}`,
      ...points.map((p, i) => `L ${toX(i).toFixed(1)} ${toDdY(Math.min(0, p.drawdown20)).toFixed(1)}`),
      `L ${toX(points.length - 1).toFixed(1)} ${ddTop}`,
      'Z',
    ].join(' ');

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = yMin + (1 - t) * (yMax - yMin);
      return { y: padT + t * (priceHeight - padT - 14), label: Math.round(val).toLocaleString() };
    });

    const candleStride = Math.max(1, Math.floor(points.length / 150));
    const candleWidth = Math.max(2, Math.min(7.5, ((width - padL - padR) / (points.length / candleStride)) * 0.54));

    return {
      width,
      priceHeight,
      ddTop,
      ddHeight,
      totalHeight,
      padL,
      padR,
      padT,
      toX,
      toY,
      toDdY,
      buildPath,
      actualFillPath,
      ddAreaPath,
      yTicks,
      candleStride,
      candleWidth,
      stressThresholdY: toDdY(-0.1),
    };
  }, [points, visibleModels, lrSegment]);

  const fanGeom = useMemo(() => {
    if (fanSteps.length === 0) return null;
    const width = 540;
    const height = 276;
    const padL = 56;
    const padR = 78;
    const padT = 22;
    const padB = 34;

    const vals: number[] = [];
    for (const s of fanSteps) {
      vals.push(s.bands.p95Low, s.bands.p95High);
      if (s.actual !== null) vals.push(s.actual);
      (Object.keys(visibleModels) as ModelId[]).forEach((m) => {
        if (visibleModels[m]) vals.push(s.forecasts[m]);
      });
    }

    const minV = Math.min(...vals);
    const maxV = Math.max(...vals);
    const span = Math.max(1, maxV - minV);
    const yMin = minV - span * 0.1;
    const yMax = maxV + span * 0.1;

    const toX = (h: number) => padL + (h / 20) * (width - padL - padR);
    const toY = (v: number) => padT + (1 - (v - yMin) / (yMax - yMin)) * (height - padT - padB);

    const buildBand = (lowKey: keyof (typeof fanSteps)[0]['bands'], highKey: keyof (typeof fanSteps)[0]['bands']) => {
      const upper = fanSteps.map((s) => `${toX(s.h).toFixed(1)},${toY(s.bands[highKey]).toFixed(1)}`).join(' ');
      const lower = [...fanSteps]
        .reverse()
        .map((s) => `${toX(s.h).toFixed(1)},${toY(s.bands[lowKey]).toFixed(1)}`)
        .join(' ');
      return `${upper} ${lower}`;
    };

    const buildEdgePath = (key: keyof (typeof fanSteps)[0]['bands']) =>
      fanSteps.map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(s.h).toFixed(1)} ${toY(s.bands[key]).toFixed(1)}`).join(' ');

    const buildModelPath = (m: ModelId) =>
      fanSteps.map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(s.h).toFixed(1)} ${toY(s.forecasts[m]).toFixed(1)}`).join(' ');

    const realizedSteps = fanSteps.filter((s) => s.actual !== null);
    const actualPath = realizedSteps
      .map((s, idx) => `${idx === 0 ? 'M' : 'L'} ${toX(s.h).toFixed(1)} ${toY(s.actual as number).toFixed(1)}`)
      .join(' ');

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = yMin + (1 - t) * (yMax - yMin);
      return { y: padT + t * (height - padT - padB), label: Math.round(val).toLocaleString() };
    });

    // De-conflict end labels at t+20 so text never overlaps.
    const lastStep = fanSteps[fanSteps.length - 1];
    const endMarkers: Array<{ id: string; label: string; y: number; color: string }> = [];
    if (lastStep.actual !== null) {
      endMarkers.push({ id: 'Actual', label: 'Actual', y: toY(lastStep.actual), color: '#f3f5f7' });
    }
    (['Persistence', 'MA20', 'LR60', 'MA50', 'Drift60'] as ModelId[]).forEach((m) => {
      if (visibleModels[m]) {
        const shortTag = m === 'Persistence' ? 'Today' : m;
        endMarkers.push({ id: m, label: shortTag, y: toY(lastStep.forecasts[m]), color: MODEL_COLORS[m] });
      }
    });
    endMarkers.sort((a, b) => a.y - b.y);
    for (let i = 1; i < endMarkers.length; i += 1) {
      if (endMarkers[i].y - endMarkers[i - 1].y < 13) {
        endMarkers[i].y = endMarkers[i - 1].y + 13;
      }
    }

    return {
      width,
      height,
      padL,
      padR,
      padT,
      padB,
      toX,
      toY,
      p95Poly: buildBand('p95Low', 'p95High'),
      p80Poly: buildBand('p80Low', 'p80High'),
      p50Poly: buildBand('p50Low', 'p50High'),
      p95UpperPath: buildEdgePath('p95High'),
      p95LowerPath: buildEdgePath('p95Low'),
      buildModelPath,
      actualPath,
      yTicks,
      endMarkers,
    };
  }, [fanSteps, visibleModels]);

  const activeFanStep =
    hoveredFanH !== null && fanSteps[hoveredFanH]
      ? fanSteps[hoveredFanH]
      : fanSteps[Math.min(horizon, fanSteps.length - 1)] ?? null;

  return (
    <section id="model-lab" ref={sectionRef} className="relative z-10 border-b border-white/10 py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#f3f5f7] sm:text-4xl">
              Interactive Forecast &amp; Error Lab
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#c6d0dd] sm:text-base">
              Test every model on real 2022–2026 daily prices for BBCA, BBRI, and BMRI. Scrub through trading days to see the fitted 60-day linear trend line, moving-average lag, margin of error, and 20-day uncertainty fan.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Model lab data source"
            className="inline-flex rounded-xl border border-white/15 bg-black/40 p-1 backdrop-blur-md"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'idx'}
              onClick={() => {
                setIsStepping(false);
                setSourceMode('idx');
              }}
              className={`relative min-h-[44px] rounded-lg px-4 text-sm font-semibold transition-colors ${
                sourceMode === 'idx' ? 'text-[#04130d]' : 'text-[#c8d0dc] hover:text-white'
              }`}
            >
              {sourceMode === 'idx' && (
                <motion.span
                  layoutId="lab-source-pill"
                  className="absolute inset-0 rounded-lg bg-[#10b981]"
                  transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                />
              )}
              <span className="relative z-10">Indonesian Banks (2022–2026)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'csv'}
              onClick={() => {
                setIsStepping(false);
                setSourceMode('csv');
              }}
              className={`relative min-h-[44px] rounded-lg px-4 text-sm font-semibold transition-colors ${
                sourceMode === 'csv' ? 'text-[#04130d]' : 'text-[#c8d0dc] hover:text-white'
              }`}
            >
              {sourceMode === 'csv' && (
                <motion.span
                  layoutId="lab-source-pill"
                  className="absolute inset-0 rounded-lg bg-[#10b981]"
                  transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                />
              )}
              <span className="relative z-10">Upload Your CSV</span>
            </button>
          </div>
        </div>

        <Glass3DCard interactiveTilt={false} className="sv-lab-shell sv-glass-workbench mt-8 p-4 sm:p-6 lg:p-8">
          <div className="flex flex-col gap-5 border-b border-white/10 pb-6 lg:flex-row lg:items-center lg:justify-between">
            {sourceMode === 'idx' ? (
              <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <span className="block text-xs font-medium text-[#9aa5b5]">
                    Select Bank (1,156 Trading Days Each)
                  </span>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {(['BBCA', 'BBRI', 'BMRI'] as StockTicker[]).map((ticker) => (
                      <button
                        key={ticker}
                        type="button"
                        onClick={() => {
                          setIsStepping(false);
                          setSelectedStock(ticker);
                          setSelectedIdx(null);
                        }}
                        className={`min-h-[44px] rounded-lg border text-xs font-bold transition-colors ${
                          selectedStock === ticker
                            ? 'border-[#10b981] bg-[#10b981]/20 text-[#34d399]'
                            : 'border-white/15 bg-black/40 text-[#c8d0dc] hover:border-white/30'
                        }`}
                      >
                        {ticker}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="window-select" className="block text-xs font-medium text-[#9aa5b5]">
                    Time Period
                  </label>
                  <select
                    id="window-select"
                    value={windowId}
                    onChange={(e) => {
                      setIsStepping(false);
                      setWindowId(e.target.value as EvaluationWindowId);
                      setSelectedIdx(null);
                    }}
                    className="mt-1.5 min-h-[44px] w-full rounded-lg border border-white/15 bg-[#070a0f] px-3 text-sm text-[#f3f5f7]"
                  >
                    {(Object.keys(EVALUATION_WINDOWS) as EvaluationWindowId[]).map((key) => (
                      <option key={key} value={key}>
                        {EVALUATION_WINDOWS[key].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#9aa5b5]">Days Ahead to Predict</span>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {([1, 5, 20] as const).map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setHorizon(h)}
                        className={`min-h-[44px] rounded-lg border text-xs font-semibold transition-colors ${
                          horizon === h
                            ? 'border-[#10b981] bg-[#10b981]/20 text-[#34d399]'
                            : 'border-white/15 bg-black/40 text-[#c8d0dc] hover:border-white/30'
                        }`}
                      >
                        {h} {h === 1 ? 'day' : 'days'}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex flex-1 flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <label
                    htmlFor="yahoo-csv-input"
                    className="inline-flex min-h-[44px] items-center rounded-lg bg-[#10b981] px-4 text-sm font-semibold text-[#04130d] transition-colors hover:bg-[#34d399]"
                  >
                    Select Yahoo Finance CSV
                  </label>
                  <input
                    id="yahoo-csv-input"
                    type="file"
                    accept=".csv,text/csv"
                    onChange={(e) => handleFileUpload(e.target.files?.[0])}
                    className="sr-only"
                  />
                  {csvState.fileName && (
                    <span className="font-mono-num text-xs text-[#c8d0dc]">
                      {csvState.fileName}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#9aa5b5]">Days ahead:</span>
                  {([1, 5, 20] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHorizon(h)}
                      className={`min-h-[44px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        horizon === h
                          ? 'border-[#10b981] bg-[#10b981]/20 text-[#34d399]'
                          : 'border-white/15 bg-black/40 text-[#c8d0dc] hover:border-white/30'
                      }`}
                    >
                      {h}d
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <AnimatePresence mode="wait">
            {sourceMode === 'csv' && csvState.status === 'empty' && (
              <motion.div
                key="csv-empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="py-12 text-center"
              >
                <h3 className="text-lg font-semibold text-[#f3f5f7]">
                  Test your own stock CSV file
                </h3>
                <p className="mx-auto mt-2 max-w-xl text-sm text-[#b4becb]">
                  BBCA, BBRI, and BMRI (2022 to Oct 2026) are already built in. Upload any Yahoo Finance CSV with `Date, Adj Close, Close, High, Low, Open, Volume` (at least {60 + horizon} rows) to inspect its models and error fans.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <label
                    htmlFor="yahoo-csv-input"
                    className="inline-flex min-h-[44px] items-center rounded-lg border border-[#10b981]/50 bg-[#10b981]/15 px-5 text-sm font-semibold text-[#34d399] hover:bg-[#10b981]/25"
                  >
                    Choose CSV File
                  </label>
                  <button
                    type="button"
                    onClick={() => setSourceMode('idx')}
                    className="min-h-[44px] rounded-lg border border-white/15 bg-black/40 px-4 text-sm font-medium text-[#d3dbe6] hover:border-white/30"
                  >
                    Return to BBCA / BBRI / BMRI
                  </button>
                </div>
              </motion.div>
            )}

            {sourceMode === 'csv' && csvState.status === 'loading' && (
              <motion.div
                key="csv-loading"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="py-12 text-center"
                role="status"
                aria-live="polite"
              >
                <p className="font-mono-num text-sm font-medium text-[#10b981]">
                  Checking {csvState.fileName} and computing rolling forecasts...
                </p>
              </motion.div>
            )}

            {sourceMode === 'csv' && csvState.status === 'error' && (
              <motion.div
                key="csv-error"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                role="alert"
                className="my-6 rounded-xl border border-[#ef4444]/40 bg-[#ef4444]/10 p-6"
              >
                <h3 className="text-base font-bold text-[#f87171]">
                  Could not load {csvState.fileName}
                </h3>
                <p className="mt-1.5 text-sm text-[#f3f5f7]">{csvState.errorMsg}</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <label
                    htmlFor="yahoo-csv-input"
                    className="inline-flex min-h-[44px] items-center rounded-lg bg-[#ef4444] px-4 text-sm font-semibold text-white hover:bg-[#dc2626]"
                  >
                    Upload Another CSV
                  </label>
                  <button
                    type="button"
                    onClick={() => setCsvState({ status: 'empty', fileName: '', rows: [] })}
                    className="min-h-[44px] rounded-lg border border-white/20 bg-black/40 px-4 text-sm font-medium text-[#f3f5f7]"
                  >
                    Reset
                  </button>
                </div>
              </motion.div>
            )}

            {activeEval && chartGeom && (
              <motion.div
                key={`eval-${activeEval.sourceLabel}-${windowId}-${horizon}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.25 }}
                className="mt-6 space-y-6"
              >
                {/* Clean single-line metadata + scrub controls (no badge clutter) */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-xs text-[#c6d0dd] sm:text-sm">
                    <span className="font-semibold text-[#34d399]">
                      {sourceMode === 'idx' ? `${selectedStock}.JK` : csvState.fileName}
                    </span>{' '}
                    · {activeEval.points.length} trading targets evaluated · {activeEval.stressCount} market-drop days (&lt;= -10% off 20-day peak).{' '}
                    {sourceMode === 'idx' && (
                      <a
                        href={`${import.meta.env.BASE_URL}data/${selectedStock}.JK.csv`}
                        download={`${selectedStock}.JK.csv`}
                        className="font-mono-num text-xs text-[#34d399] underline underline-offset-2 hover:text-white"
                      >
                        Download CSV
                      </a>
                    )}
                  </p>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsStepping(false);
                        setSelectedIdx(Math.max(0, activePointIndex - 1));
                      }}
                      className="min-h-[44px] rounded-lg border border-white/15 bg-black/40 px-3 text-xs font-medium text-[#f3f5f7] hover:border-white/35"
                    >
                      Prev Day
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsStepping((p) => !p)}
                      aria-pressed={isStepping}
                      className={`min-h-[44px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                        isStepping
                          ? 'border-[#ef4444]/60 bg-[#ef4444]/20 text-[#f87171]'
                          : 'border-[#10b981]/50 bg-[#10b981]/15 text-[#34d399]'
                      }`}
                    >
                      {isStepping ? 'Pause' : 'Animate Days'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsStepping(false);
                        setSelectedIdx(Math.min(points.length - 1, activePointIndex + 1));
                      }}
                      className="min-h-[44px] rounded-lg border border-white/15 bg-black/40 px-3 text-xs font-medium text-[#f3f5f7] hover:border-white/35"
                    >
                      Next Day
                    </button>
                  </div>
                </div>

                {/* Model visibility + Margin-of-Error focus selector */}
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-medium text-[#9aa5b5]">Show Curves:</span>
                    {(Object.keys(visibleModels) as ModelId[]).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => toggleModel(m)}
                        aria-pressed={visibleModels[m]}
                        className={`inline-flex min-h-[38px] items-center gap-2 rounded-lg border px-3 text-xs font-medium transition-colors ${
                          visibleModels[m]
                            ? 'border-white/30 bg-white/10 text-[#f3f5f7]'
                            : 'border-white/10 bg-black/30 text-[#7c8798] hover:text-[#c8d0dc]'
                        }`}
                      >
                        <span
                          className="h-2.5 w-2.5 rounded-full"
                          style={{ backgroundColor: visibleModels[m] ? MODEL_COLORS[m] : '#3a4250' }}
                          aria-hidden="true"
                        />
                        <span>{PLAIN_MODEL_NAMES[m]}</span>
                      </button>
                    ))}
                  </div>

                  <div className="flex items-center gap-2 text-xs">
                    <label htmlFor="error-focus-select" className="text-[#9aa5b5]">
                      Highlight Error Gap:
                    </label>
                    <select
                      id="error-focus-select"
                      value={errorFocusModel}
                      onChange={(e) =>
                        setErrorFocusModel(e.target.value as Exclude<ModelId, 'Persistence'>)
                      }
                      className="min-h-[38px] rounded-lg border border-white/15 bg-[#070a0f] px-2.5 text-xs font-semibold text-[#e5b84b]"
                    >
                      <option value="LR60">60-Day Trend Line (LR60)</option>
                      <option value="MA20">20-Day Average (MA20)</option>
                      <option value="MA50">50-Day Average (MA50)</option>
                      <option value="Drift60">60-Day Pace (Drift60)</option>
                    </select>
                  </div>
                </div>

                {/* Main Candlestick + Linear Regression Fit Overlay + Error Gap + Drawdown Subchart */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="rounded-xl border border-white/12 bg-[#05070a]/75 p-3 sm:p-4 lg:col-span-8">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9aa5b5]">
                      <span>
                        Price Trajectory, Fitted 60-Day Linear Regression &amp; Margin of Error ({horizon}{' '}
                        {horizon === 1 ? 'day' : 'days'} ahead)
                      </span>
                      <span className="font-mono-num text-[#e5b84b]">
                        Origin {inspected?.date} -&gt; Target {inspected?.targetDate}
                      </span>
                    </div>

                    <svg
                      viewBox={`0 0 ${chartGeom.width} ${chartGeom.totalHeight}`}
                      className="h-auto w-full select-none"
                      role="img"
                      aria-label="Stock price candlesticks, fitted 60-day linear regression line, error margin bracket, and 20-day drawdown panel"
                    >
                      <defs>
                        <linearGradient id="svActualArea" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#94a3b8" stopOpacity="0.14" />
                          <stop offset="100%" stopColor="#94a3b8" stopOpacity="0.0" />
                        </linearGradient>
                        <linearGradient id="svDdFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#ef4444" stopOpacity="0.4" />
                          <stop offset="100%" stopColor="#ef4444" stopOpacity="0.06" />
                        </linearGradient>
                      </defs>

                      {chartGeom.yTicks.map((tick) => (
                        <g key={tick.y}>
                          <line
                            x1={chartGeom.padL}
                            x2={chartGeom.width - chartGeom.padR}
                            y1={tick.y}
                            y2={tick.y}
                            stroke="rgba(255,255,255,0.08)"
                          />
                          <text
                            x={chartGeom.padL - 8}
                            y={tick.y + 4}
                            textAnchor="end"
                            fill="#8b96a6"
                            fontSize="10"
                            fontFamily="IBM Plex Mono"
                          >
                            {tick.label}
                          </text>
                        </g>
                      ))}

                      <path d={chartGeom.actualFillPath} fill="url(#svActualArea)" />

                      {points.map((p, idx) =>
                        p.isStress && idx % chartGeom.candleStride === 0 ? (
                          <rect
                            key={`stress-${p.index}`}
                            x={chartGeom.toX(idx) - chartGeom.candleWidth * 0.7}
                            y={chartGeom.padT}
                            width={chartGeom.candleWidth * 1.4}
                            height={chartGeom.priceHeight - chartGeom.padT - 14}
                            fill="rgba(239, 68, 68, 0.08)"
                          />
                        ) : null
                      )}

                      {points.map((p, idx) => {
                        if (idx % chartGeom.candleStride !== 0) return null;
                        const x = chartGeom.toX(idx);
                        const up = p.originPrice >= p.open;
                        const color = up ? 'rgba(16, 185, 129, 0.55)' : 'rgba(239, 68, 68, 0.55)';
                        const bodyTop = chartGeom.toY(Math.max(p.open, p.originPrice));
                        const bodyBot = chartGeom.toY(Math.min(p.open, p.originPrice));
                        const bodyH = Math.max(1.5, bodyBot - bodyTop);
                        return (
                          <g key={`candle-${p.index}`}>
                            <line
                              x1={x}
                              x2={x}
                              y1={chartGeom.toY(p.high)}
                              y2={chartGeom.toY(p.low)}
                              stroke={color}
                              strokeWidth={1}
                            />
                            <rect
                              x={x - chartGeom.candleWidth / 2}
                              y={bodyTop}
                              width={chartGeom.candleWidth}
                              height={bodyH}
                              fill={color}
                              rx={0.8}
                            />
                          </g>
                        );
                      })}

                      {(Object.keys(visibleModels) as ModelId[]).map((m) =>
                        visibleModels[m] ? (
                          <path
                            key={m}
                            d={chartGeom.buildPath((p) => p.forecasts[m])}
                            fill="none"
                            stroke={MODEL_COLORS[m]}
                            strokeWidth={m === 'Persistence' ? 2.1 : 1.7}
                            strokeDasharray={m === 'Drift60' ? '4 4' : undefined}
                            opacity={0.92}
                          />
                        ) : null
                      )}

                      <path
                        d={chartGeom.buildPath((p) => p.actualPrice)}
                        fill="none"
                        stroke={MODEL_COLORS.Actual}
                        strokeWidth={2.2}
                      />

                      {/* Live Fitted 60-Day Linear Regression OLS Line at Inspected Origin */}
                      {inspected && lrSegment && visibleModels.LR60 && activePointIndex >= 8 && (
                        <g>
                          <line
                            x1={chartGeom.toX(Math.max(0, activePointIndex - Math.min(59, activePointIndex)))}
                            y1={chartGeom.toY(lrSegment.startVal)}
                            x2={chartGeom.toX(activePointIndex)}
                            y2={chartGeom.toY(lrSegment.originVal)}
                            stroke="#fb7185"
                            strokeWidth="2.4"
                            strokeDasharray="6 3"
                          />
                          <circle
                            cx={chartGeom.toX(activePointIndex)}
                            cy={chartGeom.toY(lrSegment.targetVal)}
                            r="4"
                            fill="#fb7185"
                            stroke="#05070a"
                            strokeWidth="1.2"
                          />
                        </g>
                      )}

                      {/* Drawdown Subchart */}
                      <line
                        x1={chartGeom.padL}
                        x2={chartGeom.width - chartGeom.padR}
                        y1={chartGeom.ddTop}
                        y2={chartGeom.ddTop}
                        stroke="rgba(255,255,255,0.22)"
                      />
                      <text
                        x={chartGeom.padL - 8}
                        y={chartGeom.ddTop + 4}
                        textAnchor="end"
                        fill="#8b96a6"
                        fontSize="9"
                        fontFamily="IBM Plex Mono"
                      >
                        0%
                      </text>
                      <line
                        x1={chartGeom.padL}
                        x2={chartGeom.width - chartGeom.padR}
                        y1={chartGeom.stressThresholdY}
                        y2={chartGeom.stressThresholdY}
                        stroke="#ef4444"
                        strokeWidth={1}
                        strokeDasharray="3 3"
                      />
                      <text
                        x={chartGeom.padL - 8}
                        y={chartGeom.stressThresholdY + 3}
                        textAnchor="end"
                        fill="#f87171"
                        fontSize="9"
                        fontFamily="IBM Plex Mono"
                      >
                        -10%
                      </text>
                      <path d={chartGeom.ddAreaPath} fill="url(#svDdFill)" />

                      {/* Inspected Crosshair & Margin-of-Error Bracket */}
                      {inspected && (
                        <g>
                          <line
                            x1={chartGeom.toX(activePointIndex)}
                            x2={chartGeom.toX(activePointIndex)}
                            y1={chartGeom.padT}
                            y2={chartGeom.ddTop + chartGeom.ddHeight}
                            stroke="rgba(255,255,255,0.38)"
                            strokeWidth={1.1}
                            strokeDasharray="3 3"
                          />

                          {/* Margin of error vertical bracket from Actual to Focused Model Prediction */}
                          <line
                            x1={chartGeom.toX(activePointIndex)}
                            x2={chartGeom.toX(activePointIndex)}
                            y1={chartGeom.toY(inspected.actualPrice)}
                            y2={chartGeom.toY(inspected.forecasts[errorFocusModel])}
                            stroke="#e5b84b"
                            strokeWidth={3.2}
                          />
                          <circle
                            cx={chartGeom.toX(activePointIndex)}
                            cy={chartGeom.toY(inspected.actualPrice)}
                            r={4.8}
                            fill="#f3f5f7"
                            stroke="#05070a"
                            strokeWidth={1.5}
                          />
                          <circle
                            cx={chartGeom.toX(activePointIndex)}
                            cy={chartGeom.toY(inspected.forecasts[errorFocusModel])}
                            r={4.5}
                            fill="#e5b84b"
                            stroke="#05070a"
                            strokeWidth={1.5}
                          />
                          <circle
                            cx={chartGeom.toX(activePointIndex)}
                            cy={chartGeom.toDdY(Math.min(0, inspected.drawdown20))}
                            r={3.5}
                            fill={inspected.isStress ? '#ef4444' : '#10b981'}
                          />
                        </g>
                      )}

                      {points.map((_, idx) => {
                        if (points.length > 220 && idx % 2 !== 0) return null;
                        return (
                          <rect
                            key={`hit-${idx}`}
                            x={chartGeom.toX(idx) - (chartGeom.width / Math.min(220, points.length)) * 0.5}
                            y={chartGeom.padT}
                            width={Math.max(4, chartGeom.width / Math.min(220, points.length))}
                            height={chartGeom.totalHeight - chartGeom.padT}
                            fill="transparent"
                            className="cursor-crosshair"
                            onMouseEnter={() => {
                              if (!isStepping) setSelectedIdx(idx);
                            }}
                            onClick={() => {
                              setIsStepping(false);
                              setSelectedIdx(idx);
                            }}
                          />
                        );
                      })}
                    </svg>
                  </div>

                  {/* Right Inspector Card */}
                  <div className="flex flex-col justify-between rounded-xl border border-white/12 bg-[#05070a]/75 p-4 lg:col-span-4">
                    {inspected ? (
                      <div>
                        <div className="flex items-center justify-between border-b border-white/10 pb-3">
                          <div>
                            <span className="text-xs text-[#9aa5b5]">Day {inspected.date}</span>
                            <div className="font-mono-num text-sm font-bold text-[#f3f5f7]">
                              Target {inspected.targetDate}
                            </div>
                          </div>
                          <span
                            className={`rounded-md px-2 py-1 font-mono-num text-[11px] font-semibold ${
                              inspected.isStress
                                ? 'bg-[#ef4444]/20 text-[#f87171]'
                                : 'bg-[#10b981]/15 text-[#34d399]'
                            }`}
                          >
                            {(inspected.drawdown20 * 100).toFixed(1)}% off peak
                          </span>
                        </div>

                        <div className="mt-3 rounded-lg border border-[#e5b84b]/35 bg-[#e5b84b]/10 p-3">
                          <div className="text-[11px] font-medium text-[#e5b84b]">
                            Margin of Error ({PLAIN_MODEL_NAMES[errorFocusModel]})
                          </div>
                          <div className="font-mono-num mt-0.5 text-lg font-bold text-[#f3f5f7]">
                            IDR {Math.abs(inspected.errors[errorFocusModel]).toFixed(2)}{' '}
                            <span className="text-sm text-[#e5b84b]">
                              ({inspected.apePct[errorFocusModel].toFixed(2)}%)
                            </span>
                          </div>
                          <div className="font-mono-num mt-0.5 text-[11px] text-[#c8d0dc]">
                            Predicted {inspected.forecasts[errorFocusModel].toFixed(2)} vs Actual{' '}
                            {inspected.actualPrice.toFixed(2)}
                          </div>
                        </div>

                        <div className="mt-3 space-y-2">
                          {(['Persistence', 'MA20', 'LR60', 'MA50', 'Drift60'] as ModelId[]).map((m) => {
                            const dir =
                              m === 'Persistence' ? 'flat' : inspected.directionMatch[m];
                            return (
                              <div
                                key={m}
                                className="flex items-center justify-between rounded-lg border border-white/8 bg-white/[0.03] px-3 py-2 text-xs"
                              >
                                <div className="flex items-center gap-2">
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: MODEL_COLORS[m] }}
                                    aria-hidden="true"
                                  />
                                  <span className="font-medium text-[#e2e8f0]">
                                    {m === 'Persistence' ? "Today's Price" : m}
                                  </span>
                                </div>
                                <div className="flex items-center gap-2.5 font-mono-num">
                                  <span className="text-[#c8d0dc]">
                                    {inspected.apePct[m].toFixed(2)}%
                                  </span>
                                  {dir === 'flat' ? (
                                    <span className="text-[#9aa5b5]">Baseline</span>
                                  ) : (
                                    <span
                                      className={
                                        dir === 'correct'
                                          ? 'font-semibold text-[#34d399]'
                                          : 'font-semibold text-[#f87171]'
                                      }
                                    >
                                      {dir === 'correct' ? 'Right way' : 'Wrong way'}
                                    </span>
                                  )}
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    ) : null}

                    <div className="mt-4 border-t border-white/10 pt-3">
                      <label htmlFor="session-scrubber" className="flex justify-between text-xs text-[#9aa5b5]">
                        <span>Move Across Days</span>
                        <span className="font-mono-num">
                          {activePointIndex + 1} / {points.length}
                        </span>
                      </label>
                      <input
                        id="session-scrubber"
                        type="range"
                        min={0}
                        max={Math.max(0, points.length - 1)}
                        value={activePointIndex}
                        onChange={(e) => {
                          setIsStepping(false);
                          setSelectedIdx(Number(e.target.value));
                        }}
                        className="mt-2 h-2 w-full accent-[#10b981]"
                      />
                    </div>
                  </div>
                </div>

                {/* High-Craft Interactive Fan Chart (h = 0..20) */}
                {fanGeom && inspected && activeFanStep && (
                  <div className="grid grid-cols-1 gap-6 rounded-xl border border-white/12 bg-[#05070a]/75 p-4 sm:p-5 lg:grid-cols-12 lg:items-center">
                    <div className="space-y-4 lg:col-span-5">
                      <div>
                        <h3 className="text-base font-bold text-[#f3f5f7]">
                          20-Day Uncertainty Fan Chart (from {inspected.date})
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#b4becb]">
                          Shaded cones show where 50%, 80%, and 95% of past forecast errors landed from 1 to 20 trading days ahead. Hover over the fan chart to check the exact margin of error on any day.
                        </p>
                      </div>

                      <div>
                        <span className="block text-xs font-medium text-[#9aa5b5]">
                          Center Error Cones Around:
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(['Persistence', 'MA20', 'LR60', 'MA50', 'Drift60'] as ModelId[]).map((m) => (
                            <button
                              key={`fan-anchor-${m}`}
                              type="button"
                              onClick={() => setFanAnchorModel(m)}
                              className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                                fanAnchorModel === m
                                  ? 'border-[#10b981] bg-[#10b981]/20 text-[#34d399]'
                                  : 'border-white/15 bg-white/[0.03] text-[#c8d0dc] hover:border-white/30'
                              }`}
                            >
                              {m === 'Persistence' ? "Today's Price" : m}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="rounded-xl border border-white/12 bg-white/[0.03] p-3.5 text-xs">
                        <div className="flex items-center justify-between text-[#9aa5b5]">
                          <span>Day t+{activeFanStep.h} ({activeFanStep.targetDate ?? 'Beyond span'})</span>
                          <span className="font-mono-num text-[#34d399]">95% / 80% / 50% bands</span>
                        </div>
                        <div className="font-mono-num mt-2 grid grid-cols-2 gap-2">
                          <div>
                            <span className="text-[11px] text-[#9aa5b5]">Real Price</span>
                            <div className="font-bold text-[#f3f5f7]">
                              {activeFanStep.actual !== null ? `IDR ${activeFanStep.actual.toFixed(2)}` : 'N/A'}
                            </div>
                          </div>
                          <div>
                            <span className="text-[11px] text-[#9aa5b5]">{fanAnchorModel} Forecast</span>
                            <div className="font-bold text-[#e5b84b]">
                              IDR {activeFanStep.forecasts[fanAnchorModel].toFixed(2)}
                            </div>
                          </div>
                        </div>
                        <div className="font-mono-num mt-2 border-t border-white/10 pt-2 text-[11px] text-[#c8d0dc]">
                          80% Band: IDR {activeFanStep.bands.p80Low.toFixed(0)} to{' '}
                          {activeFanStep.bands.p80High.toFixed(0)}
                        </div>
                      </div>
                    </div>

                    <div className="lg:col-span-7">
                      <svg
                        viewBox={`0 0 ${fanGeom.width} ${fanGeom.height}`}
                        className="h-auto w-full select-none"
                        role="img"
                        aria-label={`20-day forecast fan chart from ${inspected.date} centered on ${fanAnchorModel}`}
                      >
                        <defs>
                          <linearGradient id="svFan95" x1="0" y1="0" x2="1" y2="0">
                            <stop
                              offset="0%"
                              stopColor={fanAnchorModel === 'Persistence' ? '#10b981' : '#ef4444'}
                              stopOpacity="0.16"
                            />
                            <stop
                              offset="100%"
                              stopColor={fanAnchorModel === 'Persistence' ? '#10b981' : '#ef4444'}
                              stopOpacity="0.06"
                            />
                          </linearGradient>
                          <linearGradient id="svFan80" x1="0" y1="0" x2="1" y2="0">
                            <stop
                              offset="0%"
                              stopColor={fanAnchorModel === 'Persistence' ? '#10b981' : '#ef4444'}
                              stopOpacity="0.28"
                            />
                            <stop
                              offset="100%"
                              stopColor={fanAnchorModel === 'Persistence' ? '#10b981' : '#ef4444'}
                              stopOpacity="0.14"
                            />
                          </linearGradient>
                          <linearGradient id="svFan50" x1="0" y1="0" x2="1" y2="0">
                            <stop
                              offset="0%"
                              stopColor={fanAnchorModel === 'Persistence' ? '#10b981' : '#ef4444'}
                              stopOpacity="0.42"
                            />
                            <stop
                              offset="100%"
                              stopColor={fanAnchorModel === 'Persistence' ? '#10b981' : '#ef4444'}
                              stopOpacity="0.24"
                            />
                          </linearGradient>
                        </defs>

                        {fanGeom.yTicks.map((tick) => (
                          <g key={`fan-y-${tick.y}`}>
                            <line
                              x1={fanGeom.padL}
                              x2={fanGeom.width - fanGeom.padR}
                              y1={tick.y}
                              y2={tick.y}
                              stroke="rgba(255,255,255,0.08)"
                            />
                            <text
                              x={fanGeom.padL - 8}
                              y={tick.y + 3.5}
                              textAnchor="end"
                              fill="#8b96a6"
                              fontSize="9.5"
                              fontFamily="IBM Plex Mono"
                            >
                              {tick.label}
                            </text>
                          </g>
                        ))}

                        {[0, 5, 10, 15, 20].map((hTick) => (
                          <g key={`fan-x-${hTick}`}>
                            <line
                              x1={fanGeom.toX(hTick)}
                              x2={fanGeom.toX(hTick)}
                              y1={fanGeom.padT}
                              y2={fanGeom.height - fanGeom.padB}
                              stroke="rgba(255,255,255,0.06)"
                            />
                            <text
                              x={fanGeom.toX(hTick)}
                              y={fanGeom.height - 10}
                              textAnchor="middle"
                              fill="#8b96a6"
                              fontSize="9.5"
                              fontFamily="IBM Plex Mono"
                            >
                              +{hTick}d
                            </text>
                          </g>
                        ))}

                        <polygon points={fanGeom.p95Poly} fill="url(#svFan95)" />
                        <polygon points={fanGeom.p80Poly} fill="url(#svFan80)" />
                        <polygon points={fanGeom.p50Poly} fill="url(#svFan50)" />
                        <path
                          d={fanGeom.p95UpperPath}
                          fill="none"
                          stroke={fanAnchorModel === 'Persistence' ? 'rgba(52,211,153,0.35)' : 'rgba(248,113,113,0.35)'}
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />
                        <path
                          d={fanGeom.p95LowerPath}
                          fill="none"
                          stroke={fanAnchorModel === 'Persistence' ? 'rgba(52,211,153,0.35)' : 'rgba(248,113,113,0.35)'}
                          strokeWidth="1"
                          strokeDasharray="3 3"
                        />

                        {(Object.keys(visibleModels) as ModelId[]).map((m) =>
                          visibleModels[m] ? (
                            <path
                              key={`fan-line-${m}`}
                              d={fanGeom.buildModelPath(m)}
                              fill="none"
                              stroke={MODEL_COLORS[m]}
                              strokeWidth={m === fanAnchorModel ? 2.4 : 1.5}
                              strokeDasharray={m === 'Drift60' ? '4 4' : undefined}
                            />
                          ) : null
                        )}

                        {fanGeom.actualPath && (
                          <path
                            d={fanGeom.actualPath}
                            fill="none"
                            stroke="#f3f5f7"
                            strokeWidth={2.5}
                          />
                        )}

                        {/* Smart non-overlapping right-edge labels */}
                        {fanGeom.endMarkers.map((mk) => (
                          <text
                            key={`mk-${mk.id}`}
                            x={fanGeom.toX(20) + 7}
                            y={mk.y + 3}
                            fill={mk.color}
                            fontSize="9.5"
                            fontFamily="IBM Plex Mono"
                            fontWeight="600"
                          >
                            {mk.label}
                          </text>
                        ))}

                        {/* Hover crosshair across t+0..t+20 */}
                        {activeFanStep && (
                          <g>
                            <line
                              x1={fanGeom.toX(activeFanStep.h)}
                              x2={fanGeom.toX(activeFanStep.h)}
                              y1={fanGeom.padT}
                              y2={fanGeom.height - fanGeom.padB}
                              stroke="rgba(255,255,255,0.4)"
                              strokeDasharray="3 3"
                            />
                            {activeFanStep.actual !== null && (
                              <circle
                                cx={fanGeom.toX(activeFanStep.h)}
                                cy={fanGeom.toY(activeFanStep.actual)}
                                r="4"
                                fill="#f3f5f7"
                              />
                            )}
                          </g>
                        )}

                        {fanSteps.map((s) => (
                          <rect
                            key={`fan-hit-${s.h}`}
                            x={fanGeom.toX(s.h) - 10}
                            y={fanGeom.padT}
                            width={20}
                            height={fanGeom.height - fanGeom.padT - fanGeom.padB}
                            fill="transparent"
                            className="cursor-crosshair"
                            onMouseEnter={() => setHoveredFanH(s.h)}
                            onMouseLeave={() => setHoveredFanH(null)}
                          />
                        ))}
                      </svg>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-white/12 bg-[#05070a]/75">
                  <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-white/10 bg-white/[0.04] text-[#9aa5b5]">
                        <th className="px-4 py-3 font-semibold">Forecast Method</th>
                        <th className="px-4 py-3 font-semibold">Avg. Error (IDR)</th>
                        <th className="px-4 py-3 font-semibold">RMSE (IDR)</th>
                        <th className="px-4 py-3 font-semibold">Avg. % Error (MAPE)</th>
                        <th className="px-4 py-3 font-semibold">Skill vs Today’s Price</th>
                        <th className="px-4 py-3 font-semibold">Direction Accuracy</th>
                        <th className="px-4 py-3 font-semibold">Wrong Way (Within 2%)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/8 font-mono-num">
                      {activeEval.metrics.map((row) => (
                        <tr key={row.model} className="hover:bg-white/[0.03]">
                          <td className="px-4 py-3 font-sans font-semibold text-[#f3f5f7]">
                            <span className="inline-flex items-center gap-2">
                              <span
                                className="h-2.5 w-2.5 rounded-full"
                                style={{ backgroundColor: MODEL_COLORS[row.model] }}
                                aria-hidden="true"
                              />
                              {PLAIN_MODEL_NAMES[row.model]}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-[#d3dbe6]">{row.mae.toFixed(2)}</td>
                          <td className="px-4 py-3 text-[#d3dbe6]">{row.rmse.toFixed(2)}</td>
                          <td className="px-4 py-3 font-semibold text-[#f3f5f7]">{row.mape.toFixed(2)}%</td>
                          <td
                            className={`px-4 py-3 font-semibold ${
                              row.model === 'Persistence'
                                ? 'text-[#34d399]'
                                : row.relativeMaeSkillPct >= 0
                                ? 'text-[#34d399]'
                                : 'text-[#f87171]'
                            }`}
                          >
                            {row.relativeMaeSkillPct >= 0 ? '+' : ''}
                            {row.relativeMaeSkillPct.toFixed(1)}%
                          </td>
                          <td className="px-4 py-3 text-[#d3dbe6]">
                            {row.balancedDirectionalAccPct === null
                              ? 'No direction call'
                              : `${row.balancedDirectionalAccPct.toFixed(2)}%`}
                          </td>
                          <td className="px-4 py-3 text-[#d3dbe6]">
                            {row.wrongDirectionUnder2Pct === null
                              ? 'N/A'
                              : row.wrongDirectionUnder2Pct.eligible === 0
                              ? '0 eligible'
                              : `${row.wrongDirectionUnder2Pct.wrong}/${row.wrongDirectionUnder2Pct.eligible} (${row.wrongDirectionUnder2Pct.pct.toFixed(1)}%)`}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </Glass3DCard>
      </div>
    </section>
  );
}
