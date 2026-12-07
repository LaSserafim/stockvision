import { useEffect, useMemo, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import historicalMarketData from '../data/historicalMarketData.json';
import { PRECISION_DIRECTION_TABLE, type StockTicker } from '../data/paperData';
import { evaluateSeries, type PriceRow } from '../engine/forecastEngine';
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
  const [hoveredDot, setHoveredDot] = useState<number | null>(null);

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

  const scatter = useMemo(() => {
    const res = evaluateSeries(
      MARKET_DATA[scatterStock],
      1,
      `${scatterStock}.JK`,
      'test-2025-2026'
    );
    const w = 440;
    const h = 280;
    const padL = 46;
    const padR = 16;
    const padT = 18;
    const padB = 34;
    const limitPct = 10;

    const toX = (pct: number) =>
      padL + ((Math.max(-limitPct, Math.min(limitPct, pct)) + limitPct) / (2 * limitPct)) * (w - padL - padR);
    const toY = (pct: number) =>
      padT + (1 - (Math.max(-limitPct, Math.min(limitPct, pct)) + limitPct) / (2 * limitPct)) * (h - padT - padB);

    const dots = res.points.map((p, idx) => {
      const actPct = ((p.actualPrice - p.originPrice) / p.originPrice) * 100;
      const predPct = ((p.forecasts[scatterModel] - p.originPrice) / p.originPrice) * 100;
      const ape = p.apePct[scatterModel];
      const withinBand = ape <= activeThresholdObj.pctVal;
      const dir = p.directionMatch[scatterModel];
      return {
        idx,
        date: p.targetDate,
        actPct,
        predPct,
        ape,
        withinBand,
        dir,
        cx: toX(actPct),
        cy: toY(predPct),
      };
    });

    const bandDelta = activeThresholdObj.pctVal;
    const bandPoly = [
      `${toX(-limitPct)},${toY(-limitPct + bandDelta)}`,
      `${toX(limitPct - bandDelta)},${toY(limitPct)}`,
      `${toX(limitPct)},${toY(limitPct)}`,
      `${toX(limitPct)},${toY(limitPct - bandDelta)}`,
      `${toX(-limitPct + bandDelta)},${toY(-limitPct)}`,
      `${toX(-limitPct)},${toY(-limitPct)}`,
    ].join(' ');

    return { w, h, padL, padR, padT, padB, limitPct, toX, toY, dots, bandPoly };
  }, [scatterStock, scatterModel, activeThresholdObj.pctVal]);

  const inspectedDot = hoveredDot !== null ? scatter.dots[hoveredDot] : null;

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
              Each dot below is a real trading day from 2025 to Oct 2026 ({scatter.dots.length} days for {scatterStock}). Even inside the shaded error band ({activeThresholdObj.label.toLowerCase()}), red dots in the opposite corners show forecasts predicting a rise on days the stock fell, or a drop on days it rose.
            </p>

            <Glass3DCard interactiveTilt={false} className="mt-6 p-4 sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2 pb-3">
                <div className="flex gap-1.5">
                  {(['BBCA', 'BBRI', 'BMRI'] as StockTicker[]).map((tk) => (
                    <button
                      key={`sc-${tk}`}
                      type="button"
                      onClick={() => {
                        setHoveredDot(null);
                        setScatterStock(tk);
                      }}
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
                      onClick={() => {
                        setHoveredDot(null);
                        setScatterModel(m);
                      }}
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
                <svg
                  viewBox={`0 0 ${scatter.w} ${scatter.h}`}
                  className="h-auto w-full select-none"
                  role="img"
                  aria-label={`Scatter plot of real ${scatterStock} actual vs ${scatterModel} predicted daily returns`}
                >
                  {/* Gridlines */}
                  {[-8, -4, 0, 4, 8].map((pct) => (
                    <g key={`sc-g-${pct}`}>
                      <line
                        x1={scatter.padL}
                        x2={scatter.w - scatter.padR}
                        y1={scatter.toY(pct)}
                        y2={scatter.toY(pct)}
                        stroke={pct === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.07)'}
                      />
                      <line
                        x1={scatter.toX(pct)}
                        x2={scatter.toX(pct)}
                        y1={scatter.padT}
                        y2={scatter.h - scatter.padB}
                        stroke={pct === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.07)'}
                      />
                      <text
                        x={scatter.padL - 8}
                        y={scatter.toY(pct) + 3.5}
                        textAnchor="end"
                        fill="#8b96a6"
                        fontSize="9"
                        fontFamily="IBM Plex Mono"
                      >
                        {pct}%
                      </text>
                      <text
                        x={scatter.toX(pct)}
                        y={scatter.h - 16}
                        textAnchor="middle"
                        fill="#8b96a6"
                        fontSize="9"
                        fontFamily="IBM Plex Mono"
                      >
                        {pct}%
                      </text>
                    </g>
                  ))}

                  {/* Shaded error margin corridor */}
                  <polygon
                    points={scatter.bandPoly}
                    fill="rgba(229, 184, 75, 0.10)"
                    stroke="rgba(229, 184, 75, 0.32)"
                    strokeDasharray="3 3"
                  />

                  {/* Scatter dots */}
                  {scatter.dots.map((d) => {
                    const isWrong = d.dir === 'wrong';
                    const isActive = hoveredDot === d.idx;
                    return (
                      <circle
                        key={`dot-${d.idx}`}
                        cx={d.cx}
                        cy={d.cy}
                        r={isActive ? 5.5 : d.withinBand ? 3.2 : 2.1}
                        fill={isWrong ? '#ef4444' : '#10b981'}
                        opacity={d.withinBand ? 0.92 : 0.28}
                        stroke={isActive ? '#ffffff' : 'none'}
                        strokeWidth={isActive ? 1.5 : 0}
                        className="cursor-pointer"
                        onMouseEnter={() => setHoveredDot(d.idx)}
                        onMouseLeave={() => setHoveredDot(null)}
                      />
                    );
                  })}

                  <text
                    x={(scatter.padL + scatter.w - scatter.padR) / 2}
                    y={scatter.h - 3}
                    textAnchor="middle"
                    fill="#9aa5b5"
                    fontSize="9"
                    fontFamily="IBM Plex Mono"
                  >
                    Actual Daily Move (%) · Highlighted dots = {activeThresholdObj.label}
                  </text>
                </svg>

                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-2 font-mono-num text-[11px] text-[#c8d0dc]">
                  {inspectedDot ? (
                    <span>
                      {inspectedDot.date}: Predicted {inspectedDot.predPct >= 0 ? '+' : ''}
                      {inspectedDot.predPct.toFixed(2)}% vs Actual {inspectedDot.actPct >= 0 ? '+' : ''}
                      {inspectedDot.actPct.toFixed(2)}% (Error {inspectedDot.ape.toFixed(2)}%)
                    </span>
                  ) : (
                    <span>Hover any dot to inspect a real trading day ({scatterStock}, {scatterModel})</span>
                  )}
                  <span className="text-[#f87171]">Red = Wrong direction</span>
                </div>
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
