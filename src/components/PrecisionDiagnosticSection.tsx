import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { EChartsOption } from 'echarts';
import historicalMarketData from '../data/historicalMarketData.json';
import { PRECISION_DIRECTION_TABLE, type StockTicker } from '../data/paperData';
import { evaluateSeries, type PriceRow } from '../engine/forecastEngine';
import { EChartBox } from './EChartBox';
import { Glass3DCard } from './Glass3DCard';

gsap.registerPlugin(ScrollTrigger);

const MARKET_DATA = historicalMarketData as Record<StockTicker, PriceRow[]>;

type ThresholdKey = 'ape1' | 'ape2' | 'ape5';
type ScatterModel = 'MA20' | 'LR60' | 'MA50' | 'Drift60';

const THRESHOLDS: Array<{ key: ThresholdKey; label: string; pctVal: number }> = [
  { key: 'ape1', label: 'Within 1%', pctVal: 1 },
  { key: 'ape2', label: 'Within 2%', pctVal: 2 },
  { key: 'ape5', label: 'Within 5%', pctVal: 5 },
];

export function PrecisionDiagnosticSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [threshold, setThreshold] = useState<ThresholdKey>('ape2');
  const [scatterStock, setScatterStock] = useState<StockTicker>('BBCA');
  const [scatterModel, setScatterModel] = useState<ScatterModel>('MA20');

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('.sv-diag-reveal', {
        y: 18,
        opacity: 0,
        duration: 0.6,
        stagger: 0.1,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: sectionRef.current,
          start: 'top 80%',
          once: true,
        },
      });
    }, sectionRef);

    return () => ctx.revert();
  }, []);

  const activeThresholdObj = THRESHOLDS.find((t) => t.key === threshold)!;
  const ma20Row = PRECISION_DIRECTION_TABLE.find((r) => r.model === 'MA20')!;
  const activeMa20 = ma20Row[threshold];

  const scatterOption: EChartsOption = useMemo(() => {
    const res = evaluateSeries(
      MARKET_DATA[scatterStock],
      1,
      `${scatterStock}.JK`,
      'test-2025-2026'
    );

    const rightDots: Array<[number, number, string, number]> = [];
    const wrongDots: Array<[number, number, string, number]> = [];

    for (const p of res.points) {
      const actPct = Number((((p.actualPrice - p.originPrice) / p.originPrice) * 100).toFixed(2));
      const predPct = Number((((p.forecasts[scatterModel] - p.originPrice) / p.originPrice) * 100).toFixed(2));
      const ape = Number(p.apePct[scatterModel].toFixed(2));
      const entry: [number, number, string, number] = [actPct, predPct, p.targetDate, ape];
      if (p.directionMatch[scatterModel] === 'wrong') {
        wrongDots.push(entry);
      } else if (p.directionMatch[scatterModel] === 'correct') {
        rightDots.push(entry);
      }
    }

    const lim = 9;
    const band = activeThresholdObj.pctVal;

    return {
      animationDuration: 350,
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'item',
        confine: true,
        backgroundColor: 'rgba(9, 13, 20, 0.94)',
        borderColor: 'rgba(255, 255, 255, 0.18)',
        textStyle: { color: '#f3f5f7', fontFamily: 'IBM Plex Mono, monospace', fontSize: 11 },
        formatter: (param: unknown) => {
          const item = param as { seriesName?: string; value?: [number, number, string, number] };
          const v = item.value;
          if (!v) return '';
          const color = item.seriesName === 'Wrong Direction' ? '#f87171' : '#34d399';
          return [
            `<div style="font-weight:700;color:${color};margin-bottom:3px">${v[2]} · ${item.seriesName}</div>`,
            `<div>Actual Move: <b>${v[0] >= 0 ? '+' : ''}${v[0]}%</b></div>`,
            `<div>${scatterModel} Forecast: <b>${v[1] >= 0 ? '+' : ''}${v[1]}%</b></div>`,
            `<div>Price Error Margin: <b>${v[3]}%</b></div>`,
          ].join('');
        },
      },
      legend: {
        top: 0,
        right: 8,
        textStyle: { color: '#b4becb', fontSize: 10 },
        data: ['Right Direction', 'Wrong Direction'],
      },
      grid: { left: 52, right: 16, top: 34, bottom: 38 },
      xAxis: {
        type: 'value',
        min: -lim,
        max: lim,
        name: 'Actual Daily Move (%)',
        nameLocation: 'middle',
        nameGap: 24,
        nameTextStyle: { color: '#9aa5b5', fontSize: 10 },
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.22)' } },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.07)' } },
        axisLabel: { color: '#8b96a6', fontSize: 9.5, fontFamily: 'IBM Plex Mono', formatter: (v: number) => `${v}%` },
      },
      yAxis: {
        type: 'value',
        min: -lim,
        max: lim,
        name: 'Predicted (%)',
        nameLocation: 'middle',
        nameGap: 36,
        nameTextStyle: { color: '#9aa5b5', fontSize: 10 },
        axisLine: { lineStyle: { color: 'rgba(255,255,255,0.22)' } },
        splitLine: { lineStyle: { color: 'rgba(255,255,255,0.07)' } },
        axisLabel: { color: '#8b96a6', fontSize: 9.5, fontFamily: 'IBM Plex Mono', formatter: (v: number) => `${v}%` },
      },
      series: [
        {
          name: 'Perfect Line',
          type: 'line',
          data: [
            [-lim, -lim],
            [lim, lim],
          ],
          symbol: 'none',
          silent: true,
          lineStyle: { color: 'rgba(255,255,255,0.25)', width: 1.2, type: 'dashed' },
        },
        {
          name: 'Upper Error Margin',
          type: 'line',
          data: [
            [-lim, -lim + band],
            [lim - band, lim],
          ],
          symbol: 'none',
          silent: true,
          lineStyle: { color: 'rgba(229, 184, 75, 0.5)', width: 1, type: 'dotted' },
        },
        {
          name: 'Lower Error Margin',
          type: 'line',
          data: [
            [-lim + band, -lim],
            [lim, lim - band],
          ],
          symbol: 'none',
          silent: true,
          lineStyle: { color: 'rgba(229, 184, 75, 0.5)', width: 1, type: 'dotted' },
        },
        {
          name: 'Right Direction',
          type: 'scatter',
          data: rightDots,
          symbolSize: (val: number[]) => (val[3] <= band ? 7.5 : 4.5),
          itemStyle: {
            color: '#10b981',
            opacity: 0.78,
          },
        },
        {
          name: 'Wrong Direction',
          type: 'scatter',
          data: wrongDots,
          symbolSize: (val: number[]) => (val[3] <= band ? 8 : 4.5),
          itemStyle: {
            color: '#ef4444',
            opacity: 0.85,
          },
        },
      ],
    };
  }, [scatterStock, scatterModel, activeThresholdObj.pctVal]);

  return (
    <section
      id="diagnostics"
      ref={sectionRef}
      className="relative z-10 border-b border-white/10 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="sv-diag-reveal lg:col-span-6">
            <h2 className="text-2xl font-bold tracking-tight text-[#f3f5f7] sm:text-4xl">
              Why forecasts that look close in price still miss direction
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-[#c6d0dd] sm:text-base">
              Each dot below is a real trading day from 2025 to Oct 2026 (434 days for {scatterStock}). Larger dots lie inside the {activeThresholdObj.label.toLowerCase()} error band, yet red dots show forecasts calling the wrong direction.
            </p>

            <Glass3DCard interactiveTilt={false} className="mt-6 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <div className="flex gap-1.5">
                  {(['BBCA', 'BBRI', 'BMRI'] as StockTicker[]).map((tk) => (
                    <button
                      key={`sc-${tk}`}
                      type="button"
                      onClick={() => setScatterStock(tk)}
                      className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-bold transition-colors ${
                        scatterStock === tk
                          ? 'border-[#10b981] bg-[#10b981]/20 text-[#34d399]'
                          : 'border-white/15 bg-black/40 text-[#c8d0dc]'
                      }`}
                    >
                      {tk}
                    </button>
                  ))}
                </div>

                <div className="flex gap-1.5">
                  {(['MA20', 'LR60', 'MA50', 'Drift60'] as ScatterModel[]).map((m) => (
                    <button
                      key={`scm-${m}`}
                      type="button"
                      onClick={() => setScatterModel(m)}
                      className={`min-h-[36px] rounded-lg border px-2.5 text-xs font-semibold transition-colors ${
                        scatterModel === m
                          ? 'border-[#e5b84b] bg-[#e5b84b]/18 text-[#e5b84b]'
                          : 'border-white/15 bg-black/40 text-[#c8d0dc]'
                      }`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              </div>

              <div className="rounded-xl border border-white/10 bg-[#05070a]/80 p-2.5">
                <EChartBox
                  option={scatterOption}
                  height={295}
                  ariaLabel={`Scatter plot of real ${scatterStock} actual vs ${scatterModel} predicted daily returns`}
                />
              </div>
            </Glass3DCard>
          </div>

          <div className="sv-diag-reveal lg:col-span-6">
            <Glass3DCard accent="crimson" interactiveTilt={false} className="p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-base font-bold text-[#f3f5f7]">
                    Wrong-Way Rate Among Close Forecasts (All 3 Banks)
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9aa5b5]">
                    Pooled across 1,302 real trading days (2025 to Oct 2026)
                  </p>
                </div>

                <div className="inline-flex rounded-lg border border-white/15 bg-black/40 p-1">
                  {THRESHOLDS.map((t) => {
                    const active = threshold === t.key;
                    return (
                      <button
                        key={t.key}
                        type="button"
                        onClick={() => setThreshold(t.key)}
                        className={`relative min-h-[40px] rounded-md px-3 text-xs font-semibold transition-colors ${
                          active ? 'text-[#04130d]' : 'text-[#c8d0dc] hover:text-white'
                        }`}
                      >
                        {active && (
                          <motion.span
                            layoutId="ape-threshold-pill"
                            className="absolute inset-0 rounded-md bg-[#10b981]"
                            transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                          />
                        )}
                        <span className="relative z-10">{t.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="mt-5 rounded-xl border border-[#ef4444]/35 bg-[#ef4444]/10 p-4">
                <div className="text-xs font-medium text-[#fca5a5]">
                  20-Day Average Wrong-Way Rate ({activeThresholdObj.label} of Real Price)
                </div>
                <div className="mt-1 flex items-baseline gap-3">
                  <span className="font-mono-num text-3xl font-extrabold text-[#f87171]">
                    {activeMa20.pct.toFixed(1)}%
                  </span>
                  <span className="font-mono-num text-xs text-[#e2e8f0]">
                    ({activeMa20.wrong} wrong-direction calls out of {activeMa20.total} close forecasts)
                  </span>
                </div>
              </div>

              <div className="mt-6 space-y-4">
                {PRECISION_DIRECTION_TABLE.map((row) => {
                  const stat = row[threshold];
                  const rightPct = Number((100 - stat.pct).toFixed(1));
                  const labelMap: Record<string, string> = {
                    Drift60: '60-Day Pace (Drift60)',
                    MA20: '20-Day Average (MA20)',
                    MA50: '50-Day Average (MA50)',
                    LR60: '60-Day Trend Line (LR60)',
                  };
                  return (
                    <div key={row.model} className="space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                        <span className="font-semibold text-[#f3f5f7]">{labelMap[row.model]}</span>
                        <span className="font-mono-num text-[#d3dbe6]">
                          <strong className="text-[#f87171]">
                            {stat.wrong}/{stat.total} ({stat.pct.toFixed(1)}%)
                          </strong>{' '}
                          wrong way · {rightPct}% right way
                        </span>
                      </div>

                      <div className="flex h-3.5 w-full overflow-hidden rounded-full border border-white/10 bg-black/50">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${stat.pct}%` }}
                          transition={{ duration: 0.45, ease: 'easeOut' }}
                          className="h-full bg-gradient-to-r from-[#dc2626] to-[#f87171]"
                        />
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${rightPct}%` }}
                          transition={{ duration: 0.45, ease: 'easeOut' }}
                          className="h-full bg-gradient-to-r from-[#059669] to-[#34d399]"
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <p className="mt-6 border-t border-white/10 pt-4 text-xs leading-relaxed text-[#b4becb]">
                Why this happens: when a forecast is close to the real price yet points the wrong way, the stock usually moved only slightly that day. Small price errors on charts hide directional mistakes.
              </p>
            </Glass3DCard>
          </div>
        </div>
      </div>
    </section>
  );
}
