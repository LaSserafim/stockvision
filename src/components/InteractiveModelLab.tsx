import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { EChartsOption, SeriesOption } from 'echarts';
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
import { EChartBox } from './EChartBox';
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

  const handleMainChartHighlight = useCallback(
    (idx: number) => {
      if (!isStepping && idx >= 0 && idx < points.length) {
        setSelectedIdx(idx);
      }
    },
    [isStepping, points.length]
  );

  // Main 2-panel ECharts option: Candlesticks + Model Forecasts + Fitted LR60 + 20d Drawdown Subchart.
  const mainChartOption: EChartsOption = useMemo(() => {
    if (points.length === 0) return {};

    const dates = points.map((p) => p.targetDate);
    const candles = points.map((p) => {
      const row = activeRows[p.index];
      const ratio = row && row.close > 0 ? row.adjClose / row.close : 1;
      return [
        Number((p.open * ratio).toFixed(2)),
        Number(p.originPrice.toFixed(2)),
        Number((p.low * ratio).toFixed(2)),
        Number((p.high * ratio).toFixed(2)),
      ];
    });
    const actuals = points.map((p) => Number(p.actualPrice.toFixed(2)));
    const drawdowns = points.map((p) => Number((p.drawdown20 * 100).toFixed(2)));

    const lrFitData: Array<number | null> = points.map(() => null);
    if (lrSegment && visibleModels.LR60 && activePointIndex >= 8) {
      const startPt = Math.max(0, activePointIndex - Math.min(59, activePointIndex));
      const span = Math.max(1, activePointIndex - startPt);
      for (let i = startPt; i <= activePointIndex; i += 1) {
        const frac = (i - startPt) / span;
        lrFitData[i] = Number(
          (lrSegment.startVal + frac * (lrSegment.originVal - lrSegment.startVal)).toFixed(2)
        );
      }
    }

    const modelSeries: SeriesOption[] = (['Persistence', 'MA20', 'LR60', 'MA50', 'Drift60'] as ModelId[])
      .filter((m) => visibleModels[m])
      .map((m) => ({
        name: PLAIN_MODEL_NAMES[m],
        type: 'line',
        data: points.map((p) => Number(p.forecasts[m].toFixed(2))),
        smooth: m === 'MA20' || m === 'MA50' ? 0.2 : false,
        showSymbol: false,
        lineStyle: {
          color: MODEL_COLORS[m],
          width: m === errorFocusModel ? 2.2 : 1.5,
          type: m === 'Drift60' ? 'dashed' : 'solid',
        },
      }));

    return {
      animationDuration: 350,
      backgroundColor: 'transparent',
      axisPointer: { link: [{ xAxisIndex: 'all' }] },
      tooltip: {
        trigger: 'axis',
        confine: true,
        axisPointer: {
          type: 'cross',
          lineStyle: { color: 'rgba(255,255,255,0.28)', type: 'dashed' },
        },
        backgroundColor: 'rgba(9, 13, 20, 0.94)',
        borderColor: 'rgba(255, 255, 255, 0.18)',
        textStyle: { color: '#f3f5f7', fontFamily: 'IBM Plex Mono, monospace', fontSize: 11 },
      },
      dataZoom:
        points.length > 90
          ? [
              { type: 'inside', xAxisIndex: [0, 1], start: Math.max(0, 100 - Math.round((90 / points.length) * 100)), end: 100 },
              {
                type: 'slider',
                xAxisIndex: [0, 1],
                bottom: 4,
                height: 18,
                borderColor: 'rgba(255,255,255,0.12)',
                fillerColor: 'rgba(16,185,129,0.18)',
                textStyle: { color: '#8b96a6', fontSize: 9 },
              },
            ]
          : undefined,
      grid: [
        { left: 60, right: 18, top: 20, height: points.length > 90 ? '54%' : '58%' },
        { left: 60, right: 18, top: points.length > 90 ? '69%' : '73%', height: '18%' },
      ],
      xAxis: [
        {
          type: 'category',
          data: dates,
          boundaryGap: true,
          axisLine: { lineStyle: { color: 'rgba(255,255,255,0.14)' } },
          axisLabel: { show: false },
          axisTick: { show: false },
        },
        {
          type: 'category',
          gridIndex: 1,
          data: dates,
          boundaryGap: true,
          axisLine: { lineStyle: { color: 'rgba(255,255,255,0.14)' } },
          axisLabel: {
            color: '#8b96a6',
            fontSize: 9.5,
            fontFamily: 'IBM Plex Mono',
            formatter: (v: string) => v.slice(2),
          },
          axisTick: { show: false },
        },
      ],
      yAxis: [
        {
          scale: true,
          splitNumber: 4,
          axisLine: { show: false },
          splitLine: { lineStyle: { color: 'rgba(255,255,255,0.07)' } },
          axisLabel: {
            color: '#8b96a6',
            fontSize: 10,
            fontFamily: 'IBM Plex Mono',
            formatter: (v: number) => Math.round(v).toLocaleString(),
          },
        },
        {
          gridIndex: 1,
          max: 0,
          splitNumber: 2,
          axisLine: { show: false },
          splitLine: { lineStyle: { color: 'rgba(255,255,255,0.06)' } },
          axisLabel: {
            color: '#8b96a6',
            fontSize: 9,
            fontFamily: 'IBM Plex Mono',
            formatter: (v: number) => `${v}%`,
          },
        },
      ],
      series: [
        {
          name: 'Origin OHLC',
          type: 'candlestick',
          data: candles,
          itemStyle: {
            color: 'rgba(16, 185, 129, 0.55)',
            color0: 'rgba(239, 68, 68, 0.55)',
            borderColor: '#10b981',
            borderColor0: '#ef4444',
          },
        },
        {
          name: 'Actual Target Price',
          type: 'line',
          data: actuals,
          showSymbol: false,
          lineStyle: { color: '#f3f5f7', width: 2.2 },
          markLine: inspected
            ? {
                symbol: ['none', 'none'],
                silent: true,
                lineStyle: { color: '#e5b84b', type: 'dashed', width: 1.2 },
                label: { show: false },
                data: [{ xAxis: activePointIndex }],
              }
            : undefined,
        },
        ...modelSeries,
        {
          name: 'Fitted 60-Day OLS Slope',
          type: 'line',
          data: lrFitData,
          showSymbol: false,
          lineStyle: { color: '#fb7185', width: 2.4, type: 'dashed' },
        },
        {
          name: '20-Day Peak Drawdown (%)',
          type: 'line',
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: drawdowns,
          showSymbol: false,
          lineStyle: { color: '#ef4444', width: 1.5 },
          areaStyle: {
            color: {
              type: 'linear',
              x: 0,
              y: 0,
              x2: 0,
              y2: 1,
              colorStops: [
                { offset: 0, color: 'rgba(239, 68, 68, 0.35)' },
                { offset: 1, color: 'rgba(239, 68, 68, 0.05)' },
              ],
            },
          },
          markLine: {
            symbol: ['none', 'none'],
            silent: true,
            lineStyle: { color: '#ef4444', type: 'dashed', width: 1 },
            label: {
              show: true,
              formatter: '-10% Stress',
              color: '#f87171',
              fontSize: 8.5,
              position: 'insideEndBottom',
            },
            data: [{ yAxis: -10 }],
          },
        },
      ],
    };
  }, [points, activeRows, visibleModels, errorFocusModel, lrSegment, activePointIndex, inspected]);

  // 20-Day Uncertainty Fan Chart option using smooth stacked bands + model curves.
  const fanChartOption: EChartsOption = useMemo(() => {
    if (fanSteps.length === 0) return {};
    const labels = fanSteps.map((s) => (s.h === 0 ? 'Origin' : `+${s.h}d`));
    const isPersist = fanAnchorModel === 'Persistence';
    const bandRgb = isPersist ? '16, 185, 129' : '239, 68, 68';

    const p95Base = fanSteps.map((s) => Number(s.bands.p95Low.toFixed(2)));
    const p95Span = fanSteps.map((s) => Number(Math.max(0, s.bands.p95High - s.bands.p95Low).toFixed(2)));
    const p80Base = fanSteps.map((s) => Number(s.bands.p80Low.toFixed(2)));
    const p80Span = fanSteps.map((s) => Number(Math.max(0, s.bands.p80High - s.bands.p80Low).toFixed(2)));
    const p50Base = fanSteps.map((s) => Number(s.bands.p50Low.toFixed(2)));
    const p50Span = fanSteps.map((s) => Number(Math.max(0, s.bands.p50High - s.bands.p50Low).toFixed(2)));

    const modelLines: SeriesOption[] = (['Persistence', 'MA20', 'LR60', 'MA50', 'Drift60'] as ModelId[])
      .filter((m) => visibleModels[m])
      .map((m) => ({
        name: PLAIN_MODEL_NAMES[m],
        type: 'line',
        data: fanSteps.map((s) => Number(s.forecasts[m].toFixed(2))),
        smooth: false,
        showSymbol: false,
        lineStyle: {
          color: MODEL_COLORS[m],
          width: m === fanAnchorModel ? 2.5 : 1.5,
          type: m === 'Drift60' ? 'dashed' : 'solid',
        },
        z: 5,
      }));

    return {
      animationDuration: 450,
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        confine: true,
        axisPointer: { type: 'line', lineStyle: { color: 'rgba(255,255,255,0.35)', type: 'dashed' } },
        backgroundColor: 'rgba(9, 13, 20, 0.94)',
        borderColor: 'rgba(255, 255, 255, 0.18)',
        textStyle: { color: '#f3f5f7', fontFamily: 'IBM Plex Mono, monospace', fontSize: 11 },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [];
          if (list.length === 0) return '';
          const h = (list[0] as { dataIndex?: number }).dataIndex ?? 0;
          const step = fanSteps[h];
          if (!step) return '';
          const anchorPred = step.forecasts[fanAnchorModel];
          const actualLine =
            step.actual !== null
              ? `<div>Real Price: <b>IDR ${step.actual.toLocaleString('en-US', { minimumFractionDigits: 2 })}</b></div>`
              : '<div>Real Price: <i>Beyond Oct 2026</i></div>';
          const errLine =
            step.actual !== null
              ? `<div>Error Margin: <b style="color:#e5b84b">IDR ${Math.abs(step.actual - anchorPred).toFixed(2)}</b> (${((Math.abs(step.actual - anchorPred) / step.actual) * 100).toFixed(2)}%)</div>`
              : '';
          return [
            `<div style="font-weight:700;margin-bottom:4px;color:#34d399">Horizon +${step.h}d (${step.targetDate ?? 'Out of span'})</div>`,
            actualLine,
            `<div>${PLAIN_MODEL_NAMES[fanAnchorModel]}: <b>IDR ${anchorPred.toFixed(2)}</b></div>`,
            errLine,
            `<div style="margin-top:4px;color:#9aa5b5">50% Core: ${Math.round(step.bands.p50Low)} - ${Math.round(step.bands.p50High)}</div>`,
            `<div style="color:#9aa5b5">95% Cone: ${Math.round(step.bands.p95Low)} - ${Math.round(step.bands.p95High)}</div>`,
          ].join('');
        },
      },
      legend: {
        top: 0,
        right: 8,
        textStyle: { color: '#b4becb', fontSize: 10 },
        itemWidth: 12,
        itemHeight: 8,
        data: [
          'Real Price',
          ...(['Persistence', 'MA20', 'LR60', 'MA50', 'Drift60'] as ModelId[])
            .filter((m) => visibleModels[m])
            .map((m) => PLAIN_MODEL_NAMES[m]),
        ],
      },
      grid: { left: 56, right: 20, top: 34, bottom: 28 },
      xAxis: {
        type: 'category',
        data: labels,
        boundaryGap: false,
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.14)' } },
        axisLabel: { color: '#8b96a6', fontSize: 9.5, fontFamily: 'IBM Plex Mono', interval: 4 },
      },
      yAxis: {
        scale: true,
        splitNumber: 4,
        axisLine: { show: false },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.07)' } },
        axisLabel: {
          color: '#8b96a6',
          fontSize: 9.5,
          fontFamily: 'IBM Plex Mono',
          formatter: (v: number) => Math.round(v).toLocaleString(),
        },
      },
      series: [
        {
          name: 'p95-base',
          type: 'line',
          data: p95Base,
          stack: 'fan95',
          smooth: 0.28,
          symbol: 'none',
          lineStyle: { opacity: 0 },
          silent: true,
        },
        {
          name: '95% Cone',
          type: 'line',
          data: p95Span,
          stack: 'fan95',
          smooth: 0.28,
          symbol: 'none',
          lineStyle: { color: `rgba(${bandRgb}, 0.35)`, width: 1, type: 'dashed' },
          areaStyle: { color: `rgba(${bandRgb}, 0.10)` },
          silent: true,
        },
        {
          name: 'p80-base',
          type: 'line',
          data: p80Base,
          stack: 'fan80',
          smooth: 0.28,
          symbol: 'none',
          lineStyle: { opacity: 0 },
          silent: true,
        },
        {
          name: '80% Cone',
          type: 'line',
          data: p80Span,
          stack: 'fan80',
          smooth: 0.28,
          symbol: 'none',
          lineStyle: { opacity: 0 },
          areaStyle: { color: `rgba(${bandRgb}, 0.15)` },
          silent: true,
        },
        {
          name: 'p50-base',
          type: 'line',
          data: p50Base,
          stack: 'fan50',
          smooth: 0.28,
          symbol: 'none',
          lineStyle: { opacity: 0 },
          silent: true,
        },
        {
          name: '50% Core',
          type: 'line',
          data: p50Span,
          stack: 'fan50',
          smooth: 0.28,
          symbol: 'none',
          lineStyle: { opacity: 0 },
          areaStyle: { color: `rgba(${bandRgb}, 0.24)` },
          silent: true,
        },
        ...modelLines,
        {
          name: 'Real Price',
          type: 'line',
          data: fanSteps.map((s) => (s.actual !== null ? Number(s.actual.toFixed(2)) : null)),
          showSymbol: false,
          lineStyle: { color: '#f3f5f7', width: 2.6 },
          z: 6,
        },
      ],
    };
  }, [fanSteps, fanAnchorModel, visibleModels]);

  return (
    <section id="model-lab" ref={sectionRef} className="relative z-10 border-b border-white/10 py-14 sm:py-20">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-[#f3f5f7] sm:text-4xl">
              Interactive Forecast &amp; Error Lab
            </h2>
            <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#c6d0dd] sm:text-base">
              Test every model on real 2022–2026 daily prices for BBCA, BBRI, and BMRI. Hover or scrub across trading days to inspect candlesticks, the fitted 60-day linear trend line, drawdown stress, and the 20-day uncertainty fan.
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

            {activeEval && points.length > 0 && (
              <motion.div
                key={`eval-${activeEval.sourceLabel}-${windowId}-${horizon}`}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ duration: 0.25 }}
                className="mt-6 space-y-6"
              >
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

                {/* Main Synchronized 2-Panel ECharts Financial Canvas + Inspector */}
                <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                  <div className="rounded-xl border border-white/12 bg-[#05070a]/75 p-3 sm:p-4 lg:col-span-8">
                    <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-[#9aa5b5]">
                      <span>
                        Candlesticks, Fitted 60-Day Linear Regression &amp; 20-Day Drawdown ({horizon}{' '}
                        {horizon === 1 ? 'day' : 'days'} ahead)
                      </span>
                      <span className="font-mono-num text-[#e5b84b]">
                        Origin {inspected?.date} -&gt; Target {inspected?.targetDate}
                      </span>
                    </div>

                    <EChartBox
                      option={mainChartOption}
                      height={380}
                      onHighlightIndex={handleMainChartHighlight}
                      ariaLabel="Interactive candlestick, moving average, 60-day linear regression slope, and 20-day drawdown stress chart"
                    />
                  </div>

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

                {/* High-Craft Interactive ECharts Fan Chart (h = 0..20) */}
                {inspected && fanSteps.length > 0 && (
                  <div className="grid grid-cols-1 gap-6 rounded-xl border border-white/12 bg-[#05070a]/75 p-4 sm:p-5 lg:grid-cols-12 lg:items-center">
                    <div className="space-y-4 lg:col-span-4">
                      <div>
                        <h3 className="text-base font-bold text-[#f3f5f7]">
                          20-Day Uncertainty Fan Chart (from {inspected.date})
                        </h3>
                        <p className="mt-1.5 text-xs leading-relaxed text-[#b4becb]">
                          Shaded bands show where 50%, 80%, and 95% of historical forecast errors landed from 1 to 20 trading days ahead. Hover anywhere on the fan chart for exact IDR margins.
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
                    </div>

                    <div className="lg:col-span-8">
                      <EChartBox
                        option={fanChartOption}
                        height={285}
                        ariaLabel={`20-day forecast uncertainty fan chart from ${inspected.date} centered on ${fanAnchorModel}`}
                      />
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
