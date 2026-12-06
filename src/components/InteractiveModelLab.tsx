import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import historicalMarketData from '../data/historicalMarketData.json';
import { MODEL_DEFINITIONS, type ModelId, type StockTicker } from '../data/paperData';
import {
  computeHorizonFan,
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

const MODEL_COLORS: Record<ModelId | 'Actual', string> = {
  Actual: '#f3f5f7',
  Persistence: '#10b981',
  Drift60: '#9aa5b5',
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
  const [windowId, setWindowId] = useState<EvaluationWindowId>('test-2025-2026');
  const [horizon, setHorizon] = useState<1 | 5 | 20>(1);
  const [fanAnchorModel, setFanAnchorModel] = useState<ModelId>('Persistence');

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
        `${selectedStock}.JK (Yahoo Finance 2022-2026)`,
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
      : Math.max(0, points.length - 25);
  const inspected = points[activePointIndex] ?? null;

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

  // Downsample candlesticks only when > 180 points so SVG stays crisp and fast on full-span view.
  const chartGeom = useMemo(() => {
    if (points.length === 0) return null;
    const width = 860;
    const priceHeight = 250;
    const ddTop = 268;
    const ddHeight = 68;
    const totalHeight = 354;
    const padL = 62;
    const padR = 16;
    const padT = 18;

    const allValues: number[] = [];
    for (const p of points) {
      allValues.push(p.high, p.low, p.actualPrice);
      (Object.keys(visibleModels) as ModelId[]).forEach((m) => {
        if (visibleModels[m]) allValues.push(p.forecasts[m]);
      });
    }

    const minVal = Math.min(...allValues);
    const maxVal = Math.max(...allValues);
    const span = Math.max(1, maxVal - minVal);
    const yMin = minVal - span * 0.08;
    const yMax = maxVal + span * 0.08;

    const toX = (i: number) =>
      padL + (i / Math.max(1, points.length - 1)) * (width - padL - padR);
    const toY = (v: number) =>
      padT + (1 - (v - yMin) / (yMax - yMin)) * (priceHeight - padT - 12);

    const minDd = Math.min(-0.14, ...points.map((p) => p.drawdown20));
    const toDdY = (dd: number) => ddTop + (dd / minDd) * ddHeight;

    const buildPath = (getter: (p: (typeof points)[number]) => number) =>
      points
        .map((p, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(getter(p)).toFixed(1)}`)
        .join(' ');

    const ddAreaPath = [
      `M ${toX(0).toFixed(1)} ${ddTop}`,
      ...points.map((p, i) => `L ${toX(i).toFixed(1)} ${toDdY(Math.min(0, p.drawdown20)).toFixed(1)}`),
      `L ${toX(points.length - 1).toFixed(1)} ${ddTop}`,
      'Z',
    ].join(' ');

    const yTicks = [0, 0.25, 0.5, 0.75, 1].map((t) => {
      const val = yMin + (1 - t) * (yMax - yMin);
      return { y: padT + t * (priceHeight - padT - 12), label: Math.round(val).toLocaleString() };
    });

    const candleStride = Math.max(1, Math.floor(points.length / 160));
    const candleWidth = Math.max(1.8, Math.min(7, ((width - padL - padR) / (points.length / candleStride)) * 0.52));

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
      ddAreaPath,
      yTicks,
      candleStride,
      candleWidth,
      stressThresholdY: toDdY(-0.1),
    };
  }, [points, visibleModels]);

  const fanGeom = useMemo(() => {
    if (fanSteps.length === 0) return null;
    const width = 460;
    const height = 250;
    const padL = 56;
    const padR = 18;
    const padT = 18;
    const padB = 30;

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
    const yMin = minV - span * 0.08;
    const yMax = maxV + span * 0.08;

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
      buildModelPath,
      actualPath,
      yTicks,
    };
  }, [fanSteps, visibleModels]);

  return (
    <section id="model-lab" ref={sectionRef} className="border-b border-white/10 bg-[#07080a] py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <p className="font-mono-num text-xs font-semibold text-[#10b981]">
              SECTION 01 · LIVE HISTORICAL MODEL &amp; FAN DIAGRAM WORKBENCH
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#f3f5f7] sm:text-4xl">
              Inspect 3,468 real IDX banking sessions (Jan 2022 to Oct 2026)
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#b4becb] sm:text-base">
              Built directly on the fetched Yahoo Finance records for BBCA.JK, BBRI.JK, and BMRI.JK (1,156 sessions each). Inspect real OHLC candlesticks, 20-session drawdown stress, out-of-sample error fan cones, and exact reproduced tables.
            </p>
          </div>

          <div
            role="tablist"
            aria-label="Model lab data source"
            className="inline-flex rounded-lg border border-white/15 bg-[#0e1116] p-1"
          >
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'idx'}
              onClick={() => {
                setIsStepping(false);
                setSourceMode('idx');
              }}
              className={`relative min-h-[44px] rounded-md px-4 text-sm font-semibold transition-colors ${
                sourceMode === 'idx' ? 'text-[#04130d]' : 'text-[#c8d0dc] hover:text-white'
              }`}
            >
              {sourceMode === 'idx' && (
                <motion.span
                  layoutId="lab-source-pill"
                  className="absolute inset-0 rounded-md bg-[#10b981]"
                  transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                />
              )}
              <span className="relative z-10">IDX Dataset (2022 to Oct 2026)</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={sourceMode === 'csv'}
              onClick={() => {
                setIsStepping(false);
                setSourceMode('csv');
              }}
              className={`relative min-h-[44px] rounded-md px-4 text-sm font-semibold transition-colors ${
                sourceMode === 'csv' ? 'text-[#04130d]' : 'text-[#c8d0dc] hover:text-white'
              }`}
            >
              {sourceMode === 'csv' && (
                <motion.span
                  layoutId="lab-source-pill"
                  className="absolute inset-0 rounded-md bg-[#10b981]"
                  transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                />
              )}
              <span className="relative z-10">Upload Custom CSV</span>
            </button>
          </div>
        </div>

        <Glass3DCard interactiveTilt={false} className="sv-lab-shell sv-glass-workbench mt-8 p-4 sm:p-6 lg:p-8">
          <div className="flex flex-col gap-5 border-b border-white/10 pb-6 lg:flex-row lg:items-center lg:justify-between">
            {sourceMode === 'idx' ? (
              <div className="grid flex-1 grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <span className="block text-xs font-medium text-[#9aa5b5]">
                    Indonesian Banking Equity (1,156 rows each)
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
                        className={`min-h-[44px] rounded-md border text-xs font-bold transition-colors ${
                          selectedStock === ticker
                            ? 'border-[#10b981] bg-[#10b981]/20 text-[#34d399]'
                            : 'border-white/15 bg-[#07080a] text-[#c8d0dc] hover:border-white/30'
                        }`}
                      >
                        {ticker}.JK
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label htmlFor="window-select" className="block text-xs font-medium text-[#9aa5b5]">
                    Chronological Evaluation Window
                  </label>
                  <select
                    id="window-select"
                    value={windowId}
                    onChange={(e) => {
                      setIsStepping(false);
                      setWindowId(e.target.value as EvaluationWindowId);
                      setSelectedIdx(null);
                    }}
                    className="mt-1.5 min-h-[44px] w-full rounded-md border border-white/15 bg-[#07080a] px-3 text-sm text-[#f3f5f7]"
                  >
                    {(Object.keys(EVALUATION_WINDOWS) as EvaluationWindowId[]).map((key) => (
                      <option key={key} value={key}>
                        {EVALUATION_WINDOWS[key].label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <span className="block text-xs font-medium text-[#9aa5b5]">Forecast Horizon (h)</span>
                  <div className="mt-1.5 grid grid-cols-3 gap-1.5">
                    {([1, 5, 20] as const).map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => setHorizon(h)}
                        className={`min-h-[44px] rounded-md border text-xs font-semibold transition-colors ${
                          horizon === h
                            ? 'border-[#10b981] bg-[#10b981]/18 text-[#34d399]'
                            : 'border-white/15 bg-[#07080a] text-[#c8d0dc] hover:border-white/30'
                        }`}
                      >
                        {h} {h === 1 ? 'session' : 'sessions'}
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
                    className="inline-flex min-h-[44px] items-center rounded-md bg-[#10b981] px-4 text-sm font-semibold text-[#04130d] transition-colors hover:bg-[#34d399]"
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
                      File: {csvState.fileName}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs text-[#9aa5b5]">Horizon:</span>
                  {([1, 5, 20] as const).map((h) => (
                    <button
                      key={h}
                      type="button"
                      onClick={() => setHorizon(h)}
                      className={`min-h-[44px] rounded-md border px-3 text-xs font-semibold transition-colors ${
                        horizon === h
                          ? 'border-[#10b981] bg-[#10b981]/18 text-[#34d399]'
                          : 'border-white/15 bg-[#07080a] text-[#c8d0dc] hover:border-white/30'
                      }`}
                    >
                      h={h}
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
                  Upload any external Yahoo Finance CSV to audit out-of-sample
                </h3>
                <p className="mx-auto mt-2 max-w-xl text-sm text-[#b4becb]">
                  BBCA.JK, BBRI.JK, and BMRI.JK (2022 to Oct 2026) are already loaded in the primary tab. Upload another CSV containing `Date, Adj Close, Close, High, Low, Open, Volume` (at least {60 + horizon} rows) to test additional equities in-browser.
                </p>
                <div className="mt-5 flex flex-wrap justify-center gap-3">
                  <label
                    htmlFor="yahoo-csv-input"
                    className="inline-flex min-h-[44px] items-center rounded-md border border-[#10b981]/50 bg-[#10b981]/15 px-5 text-sm font-semibold text-[#34d399] hover:bg-[#10b981]/25"
                  >
                    Choose Local CSV File
                  </label>
                  <button
                    type="button"
                    onClick={() => setSourceMode('idx')}
                    className="min-h-[44px] rounded-md border border-white/15 bg-[#0e1116] px-4 text-sm font-medium text-[#d3dbe6] hover:border-white/30"
                  >
                    Back to IDX Dataset (2022 to Oct 2026)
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
                  Validating {csvState.fileName} and computing rolling OLS/MA windows...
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
                  CSV validation failed for {csvState.fileName}
                </h3>
                <p className="mt-1.5 text-sm text-[#f3f5f7]">{csvState.errorMsg}</p>
                <div className="mt-4 flex flex-wrap gap-3">
                  <label
                    htmlFor="yahoo-csv-input"
                    className="inline-flex min-h-[44px] items-center rounded-md bg-[#ef4444] px-4 text-sm font-semibold text-white hover:bg-[#dc2626]"
                  >
                    Upload Corrected CSV
                  </label>
                  <button
                    type="button"
                    onClick={() => setCsvState({ status: 'empty', fileName: '', rows: [] })}
                    className="min-h-[44px] rounded-md border border-white/20 bg-[#07080a] px-4 text-sm font-medium text-[#f3f5f7]"
                  >
                    Reset Uploader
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
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded border border-[#10b981]/40 bg-[#10b981]/15 px-2.5 py-1 text-xs font-semibold text-[#34d399]">
                      REAL YAHOO FINANCE DATA (2022 TO OCT 2026)
                    </span>
                    <span className="text-xs text-[#b4becb]">
                      {sourceMode === 'idx'
                        ? `${EVALUATION_WINDOWS[windowId].description} (${activeEval.points.length} evaluated targets, ${activeEval.stressCount} stress origins)`
                        : `${activeEval.rowCount} sessions · ${activeEval.points.length} origins · ${activeEval.stressCount} drawdown stress origins`}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setIsStepping(false);
                        setSelectedIdx(Math.max(0, activePointIndex - 1));
                      }}
                      className="min-h-[44px] rounded-md border border-white/15 bg-[#07080a] px-3 text-xs font-medium text-[#f3f5f7] hover:border-white/35"
                    >
                      Prev Session
                    </button>
                    <button
                      type="button"
                      onClick={() => setIsStepping((p) => !p)}
                      aria-pressed={isStepping}
                      className={`min-h-[44px] rounded-md border px-3 text-xs font-semibold transition-colors ${
                        isStepping
                          ? 'border-[#ef4444]/60 bg-[#ef4444]/20 text-[#f87171]'
                          : 'border-[#10b981]/50 bg-[#10b981]/15 text-[#34d399]'
                      }`}
                    >
                      {isStepping ? 'Pause Scrub' : 'Play Scrub'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setIsStepping(false);
                        setSelectedIdx(Math.min(points.length - 1, activePointIndex + 1));
                      }}
                      className="min-h-[44px] rounded-md border border-white/15 bg-[#07080a] px-3 text-xs font-medium text-[#f3f5f7] hover:border-white/35"
                    >
                      Next Session
                    </button>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap gap-2 text-xs">
                    {Object.entries(activeEval.validationChecks).map(([k, passed]) => (
                      <span
                        key={k}
                        className={`rounded border px-2.5 py-1 font-mono-num ${
                          passed
                            ? 'border-[#10b981]/35 bg-[#10b981]/10 text-[#34d399]'
                            : 'border-[#ef4444]/35 bg-[#ef4444]/10 text-[#f87171]'
                        }`}
                      >
                        {k}: {passed ? 'PASS' : 'FAIL'}
                      </span>
                    ))}
                  </div>

                  {sourceMode === 'idx' && (
                    <a
                      href={`${import.meta.env.BASE_URL}data/${selectedStock}.JK.csv`}
                      download={`${selectedStock}.JK.csv`}
                      className="inline-flex min-h-[38px] items-center rounded border border-white/15 bg-[#07080a] px-3 font-mono-num text-xs text-[#c8d0dc] hover:border-white/35 hover:text-white"
                    >
                      Download {selectedStock}.JK.csv (1,156 rows)
                    </a>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-xs font-medium text-[#9aa5b5]">Overlay Models:</span>
                  {(Object.keys(visibleModels) as ModelId[]).map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => toggleModel(m)}
                      aria-pressed={visibleModels[m]}
                      className={`inline-flex min-h-[38px] items-center gap-2 rounded-md border px-3 text-xs font-medium transition-colors ${
                        visibleModels[m]
                          ? 'border-white/30 bg-white/10 text-[#f3f5f7]'
                          : 'border-white/10 bg-[#07080a] text-[#7c8798] hover:text-[#c8d0dc]'
                      }`}
                    >
                      <span
                        className="h-2.5 w-2.5 rounded-full"
                        style={{ backgroundColor: visibleModels[m] ? MODEL_COLORS[m] : '#3a4250' }}
                        aria-hidden="true"
                      />
                      <span>{MODEL_DEFINITIONS[m].shortName}</span>
                    </button>
                  ))}
                </div>

                {/* Primary Candlestick + Drawdown Subchart + Session Inspector */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="rounded-xl border border-white/10 bg-[#07080a]/90 p-3 sm:p-4 lg:col-span-8">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9aa5b5]">
                      <span>
                        {sourceMode === 'idx' ? `${selectedStock}.JK` : csvState.fileName} Real Adjusted &amp; OHLC Trajectory (h = {horizon}{' '}
                        {horizon === 1 ? 'session' : 'sessions'})
                      </span>
                      <span className="font-mono-num text-[#e5b84b]">
                        Origin {inspected?.date} · Target {inspected?.targetDate}
                      </span>
                    </div>

                    <svg
                      viewBox={`0 0 ${chartGeom.width} ${chartGeom.totalHeight}`}
                      className="h-auto w-full select-none"
                      role="img"
                      aria-label="Real historical prices with forecasting model trajectories and 20-session drawdown stress panel"
                    >
                      <defs>
                        <linearGradient id="svDdFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#ef4444" stopOpacity="0.35" />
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

                      {points.map((p, idx) =>
                        p.isStress && idx % chartGeom.candleStride === 0 ? (
                          <rect
                            key={`stress-${p.index}`}
                            x={chartGeom.toX(idx) - chartGeom.candleWidth * 0.7}
                            y={chartGeom.padT}
                            width={chartGeom.candleWidth * 1.4}
                            height={chartGeom.priceHeight - chartGeom.padT - 12}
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
                            opacity={0.95}
                          />
                        ) : null
                      )}

                      <path
                        d={chartGeom.buildPath((p) => p.actualPrice)}
                        fill="none"
                        stroke={MODEL_COLORS.Actual}
                        strokeWidth={2.1}
                      />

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

                      {inspected && (
                        <g>
                          <line
                            x1={chartGeom.toX(activePointIndex)}
                            x2={chartGeom.toX(activePointIndex)}
                            y1={chartGeom.padT}
                            y2={chartGeom.ddTop + chartGeom.ddHeight}
                            stroke="#e5b84b"
                            strokeWidth={1.3}
                            strokeDasharray="3 3"
                          />
                          <circle
                            cx={chartGeom.toX(activePointIndex)}
                            cy={chartGeom.toY(inspected.actualPrice)}
                            r={4.8}
                            fill="#f3f5f7"
                            stroke="#07080a"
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

                  <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#07080a]/90 p-4 lg:col-span-4">
                    {inspected ? (
                      <div>
                        <div className="flex items-center justify-between border-b border-white/10 pb-3">
                          <div>
                            <span className="text-xs text-[#9aa5b5]">Origin {inspected.date}</span>
                            <div className="font-mono-num text-sm font-bold text-[#f3f5f7]">
                              Target {inspected.targetDate}
                            </div>
                          </div>
                          <span
                            className={`rounded px-2 py-1 font-mono-num text-[11px] font-semibold ${
                              inspected.isStress
                                ? 'bg-[#ef4444]/20 text-[#f87171]'
                                : 'bg-[#10b981]/15 text-[#34d399]'
                            }`}
                          >
                            DD {(inspected.drawdown20 * 100).toFixed(1)}%
                          </span>
                        </div>

                        <div className="mt-3 grid grid-cols-2 gap-2 text-xs">
                          <div className="rounded bg-[#0e1116] p-2.5">
                            <span className="text-[#9aa5b5]">Origin Adj Close</span>
                            <div className="font-mono-num mt-0.5 font-semibold text-[#f3f5f7]">
                              IDR {inspected.originPrice.toFixed(2)}
                            </div>
                          </div>
                          <div className="rounded bg-[#0e1116] p-2.5">
                            <span className="text-[#9aa5b5]">Observed P_t+h</span>
                            <div className="font-mono-num mt-0.5 font-semibold text-[#f3f5f7]">
                              IDR {inspected.actualPrice.toFixed(2)}
                            </div>
                          </div>
                        </div>

                        <div className="mt-3 space-y-2">
                          {(['Persistence', 'MA20', 'LR60', 'MA50', 'Drift60'] as ModelId[]).map((m) => {
                            const dir =
                              m === 'Persistence' ? 'flat' : inspected.directionMatch[m];
                            return (
                              <div
                                key={m}
                                className="flex items-center justify-between rounded border border-white/8 bg-[#0e1116] px-3 py-2 text-xs"
                              >
                                <div className="flex items-center gap-2">
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{ backgroundColor: MODEL_COLORS[m] }}
                                    aria-hidden="true"
                                  />
                                  <span className="font-medium text-[#e2e8f0]">{m}</span>
                                </div>
                                <div className="flex items-center gap-3 font-mono-num">
                                  <span className="text-[#c8d0dc]">
                                    {inspected.apePct[m].toFixed(2)}% APE
                                  </span>
                                  {dir === 'flat' ? (
                                    <span className="text-[#9aa5b5]">Benchmark</span>
                                  ) : (
                                    <span
                                      className={
                                        dir === 'correct'
                                          ? 'font-semibold text-[#34d399]'
                                          : 'font-semibold text-[#f87171]'
                                      }
                                    >
                                      {dir === 'correct' ? 'DIR OK' : 'WRONG DIR'}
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
                        <span>Session Origin Scrubber</span>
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

                {/* Live 20-Session Empirical Fan Diagram */}
                {fanGeom && inspected && (
                  <div className="grid grid-cols-1 gap-6 rounded-xl border border-white/10 bg-[#07080a]/90 p-4 lg:grid-cols-12 lg:items-center">
                    <div className="lg:col-span-5">
                      <span className="font-mono-num text-xs font-semibold text-[#10b981]">
                        EMPIRICAL HORIZON FAN DIAGRAM (h = 0..20)
                      </span>
                      <h3 className="mt-1 text-base font-bold text-[#f3f5f7]">
                        Out-of-sample error cones from {inspected.date}
                      </h3>
                      <p className="mt-2 text-xs leading-relaxed text-[#b4becb]">
                        Cones show the empirical 50%, 80%, and 95% residual intervals computed strictly from prior historical sessions up to {inspected.date}, compared against realized outcomes (white line).
                      </p>

                      <div className="mt-4">
                        <span className="block text-xs font-medium text-[#9aa5b5]">
                          Anchor Fan Cones to Model Residuals:
                        </span>
                        <div className="mt-2 flex flex-wrap gap-1.5">
                          {(['Persistence', 'MA20', 'LR60', 'MA50', 'Drift60'] as ModelId[]).map((m) => (
                            <button
                              key={`fan-anchor-${m}`}
                              type="button"
                              onClick={() => setFanAnchorModel(m)}
                              className={`min-h-[38px] rounded border px-3 text-xs font-semibold transition-colors ${
                                fanAnchorModel === m
                                  ? 'border-[#10b981] bg-[#10b981]/20 text-[#34d399]'
                                  : 'border-white/15 bg-[#0e1116] text-[#c8d0dc] hover:border-white/30'
                              }`}
                            >
                              {m}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="mt-4 flex flex-wrap gap-3 font-mono-num text-[11px] text-[#9aa5b5]">
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-sm border border-[#10b981]/40 bg-[#10b981]/20" />
                          95% Cone
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-sm bg-[#10b981]/35" />
                          80% Cone
                        </span>
                        <span className="inline-flex items-center gap-1.5">
                          <span className="h-2.5 w-2.5 rounded-sm bg-[#10b981]/55" />
                          50% Core
                        </span>
                      </div>
                    </div>

                    <div className="lg:col-span-7">
                      <svg
                        viewBox={`0 0 ${fanGeom.width} ${fanGeom.height}`}
                        className="h-auto w-full select-none"
                        role="img"
                        aria-label={`20-session forecast fan diagram from origin ${inspected.date} anchored on ${fanAnchorModel}`}
                      >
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
                              t+{hTick}
                            </text>
                          </g>
                        ))}

                        <polygon
                          points={fanGeom.p95Poly}
                          fill={fanAnchorModel === 'Persistence' ? 'rgba(16, 185, 129, 0.12)' : 'rgba(239, 68, 68, 0.12)'}
                        />
                        <polygon
                          points={fanGeom.p80Poly}
                          fill={fanAnchorModel === 'Persistence' ? 'rgba(16, 185, 129, 0.20)' : 'rgba(239, 68, 68, 0.20)'}
                        />
                        <polygon
                          points={fanGeom.p50Poly}
                          fill={fanAnchorModel === 'Persistence' ? 'rgba(16, 185, 129, 0.30)' : 'rgba(239, 68, 68, 0.30)'}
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
                            strokeWidth={2.3}
                          />
                        )}
                      </svg>
                    </div>
                  </div>
                )}

                <div className="overflow-x-auto rounded-xl border border-white/10 bg-[#07080a]">
                  <table className="w-full min-w-[680px] border-collapse text-left text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-white/10 bg-[#0e1116] text-[#9aa5b5]">
                        <th className="px-4 py-3 font-semibold">Model</th>
                        <th className="px-4 py-3 font-semibold">MAE (IDR)</th>
                        <th className="px-4 py-3 font-semibold">RMSE (IDR)</th>
                        <th className="px-4 py-3 font-semibold">MAPE (%)</th>
                        <th className="px-4 py-3 font-semibold">Rel. MAE Skill</th>
                        <th className="px-4 py-3 font-semibold">Balanced Dir. Acc</th>
                        <th className="px-4 py-3 font-semibold">Wrong Dir (APE &lt;= 2%)</th>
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
                              {MODEL_DEFINITIONS[row.model].shortName}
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
                              ? 'Omitted (0 call)'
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
