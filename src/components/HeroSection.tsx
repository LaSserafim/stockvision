import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import historicalMarketData from '../data/historicalMarketData.json';
import { PAPER_META, WORKED_EXAMPLE_BBCA } from '../data/paperData';
import type { PriceRow } from '../engine/forecastEngine';
import { Glass3DCard } from './Glass3DCard';

const MARKET_SERIES = historicalMarketData as Record<'BBCA' | 'BBRI' | 'BMRI', PriceRow[]>;

interface HeroSectionProps {
  onOpenLab: () => void;
  onOpenRecord: () => void;
}

export function HeroSection({ onOpenLab, onOpenRecord }: HeroSectionProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const [viewMode, setViewMode] = useState<'comparison' | 'anatomy'>('comparison');
  const [hoveredStep, setHoveredStep] = useState<number | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !heroRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('.sv-hero-reveal', {
        y: 18,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power2.out',
      });

      gsap.fromTo(
        '.sv-hero-draw',
        { strokeDashoffset: 700 },
        { strokeDashoffset: 0, duration: 1.0, delay: 0.25, stagger: 0.14, ease: 'power2.out' }
      );
    }, heroRef);

    return () => ctx.revert();
  }, []);

  const ex = WORKED_EXAMPLE_BBCA;

  // Pull the real 14-session BBCA lead-in through 2 Jan 2025 -> 3 Jan 2025.
  const leadIn = useMemo(() => {
    const bbca = MARKET_SERIES.BBCA;
    const originIdx = bbca.findIndex((r) => r.date === '2025-01-02');
    const startIdx = Math.max(20, originIdx - 12);
    const items: Array<{ date: string; actual: number; ma20: number }> = [];

    for (let i = startIdx; i <= originIdx; i += 1) {
      const ma20 =
        bbca.slice(i - 19, i + 1).reduce((acc, row) => acc + row.adjClose, 0) / 20;
      items.push({ date: bbca[i].date, actual: bbca[i].adjClose, ma20 });
    }
    return {
      history: items,
      origin: items[items.length - 1],
      targetActual: bbca[originIdx + 1].adjClose,
      targetDate: bbca[originIdx + 1].date,
      ma20Forecast: items[items.length - 1].ma20,
    };
  }, []);

  const geom = useMemo(() => {
    const w = 510;
    const h = 248;
    const padL = 56;
    const padR = 16;
    const padT = 28;
    const padB = 34;

    const allPrices = [
      ...leadIn.history.map((d) => d.actual),
      ...leadIn.history.map((d) => d.ma20),
      leadIn.targetActual,
      leadIn.ma20Forecast,
      leadIn.targetActual * 1.022,
      leadIn.targetActual * 0.978,
    ];
    const minP = Math.min(...allPrices);
    const maxP = Math.max(...allPrices);
    const yMin = Math.floor((minP - 45) / 50) * 50;
    const yMax = Math.ceil((maxP + 45) / 50) * 50;

    // Reserve the right 120px span exclusively for the 2 Jan -> 3 Jan forecast divergence.
    const xOrigin = 276;
    const xTarget = 396;
    const xEnd = w - padR;
    const histCount = Math.max(1, leadIn.history.length - 1);
    const toX = (col: number) =>
      col <= histCount ? padL + (col / histCount) * (xOrigin - padL) : xTarget;
    const toY = (price: number) => padT + (1 - (price - yMin) / (yMax - yMin)) * (h - padT - padB);

    const actualHistoryPath = leadIn.history
      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(d.actual).toFixed(1)}`)
      .join(' ');
    const ma20HistoryPath = leadIn.history
      .map((d, i) => `${i === 0 ? 'M' : 'L'} ${toX(i).toFixed(1)} ${toY(d.ma20).toFixed(1)}`)
      .join(' ');

    const yOrigin = toY(leadIn.origin.actual);
    const yForecast = toY(leadIn.ma20Forecast);
    const yTarget = toY(leadIn.targetActual);
    const yBandTop = toY(leadIn.targetActual * 1.02);
    const yBandBot = toY(leadIn.targetActual * 0.98);

    const yTicks = [yMin + 50, Math.round((yMin + yMax) / 2), yMax - 50];

    return {
      w,
      h,
      padL,
      padR,
      padT,
      padB,
      toX,
      toY,
      actualHistoryPath,
      ma20HistoryPath,
      xOrigin,
      xTarget,
      xEnd,
      yOrigin,
      yForecast,
      yTarget,
      yBandTop,
      yBandBot,
      yTicks,
    };
  }, [leadIn]);

  const activePoint =
    hoveredStep !== null
      ? hoveredStep < leadIn.history.length
        ? {
            label: leadIn.history[hoveredStep].date,
            actual: leadIn.history[hoveredStep].actual,
            ma20: leadIn.history[hoveredStep].ma20,
          }
        : {
            label: `${leadIn.targetDate} (Next Day)`,
            actual: leadIn.targetActual,
            ma20: leadIn.ma20Forecast,
          }
      : null;

  return (
    <section
      id="top"
      ref={heroRef}
      className="relative border-b border-white/10 py-12 sm:py-16 lg:py-20"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-start lg:gap-10 lg:px-8">
        <div className="lg:col-span-6">
          <p className="sv-hero-reveal text-sm font-medium text-[#34d399]">
            {PAPER_META.institution} · Jan 2022 to Oct 2026
          </p>

          <h1 className="sv-hero-reveal mt-3 text-3xl font-extrabold tracking-tight text-[#f3f5f7] sm:text-5xl sm:leading-[1.08]">
            Close in price, wrong in direction.
          </h1>

          <p className="sv-hero-reveal mt-4 max-w-2xl text-base leading-relaxed text-[#c6d0dd] sm:text-lg">
            We tested popular stock-chart tools (20-day and 50-day moving averages, plus a 60-day linear trend line) across{' '}
            <span className="font-mono-num font-semibold text-[#f3f5f7]">3,468</span> real trading days of Indonesia’s largest banks (BBCA, BBRI, BMRI). Simply assuming tomorrow’s price equals today’s price achieved a{' '}
            <span className="font-mono-num font-semibold text-[#34d399]">1.61%</span> average error, beating every chart model. Even when forecasts landed within 2% of the true price, they pointed the wrong way{' '}
            <span className="font-mono-num font-semibold text-[#f87171]">24.7%</span> of the time.
          </p>

          <div className="sv-hero-reveal mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onOpenLab}
              className="min-h-[44px] rounded-lg bg-[#10b981] px-5 py-2.5 text-sm font-semibold text-[#04130d] shadow-lg shadow-[#10b981]/20 transition-colors hover:bg-[#34d399]"
            >
              Explore Interactive Model
            </button>
            <button
              type="button"
              onClick={onOpenRecord}
              className="min-h-[44px] rounded-lg border border-white/20 bg-white/[0.05] px-5 py-2.5 text-sm font-semibold text-[#f3f5f7] backdrop-blur-md transition-colors hover:border-white/35 hover:bg-white/[0.1]"
            >
              View 2022–2026 Results
            </button>
          </div>

          <div className="sv-hero-reveal mt-8 border-t border-white/10 pt-5">
            <h2 className="text-xs font-semibold text-[#9aa5b5]">Research Team</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#d3dbe6]">
              {PAPER_META.authors.join(' · ')}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="sv-panel rounded-xl p-3.5">
                <dt className="text-xs text-[#9aa5b5]">Daily Records</dt>
                <dd className="font-mono-num mt-0.5 text-lg font-bold text-[#f3f5f7]">
                  3,468 days
                </dd>
              </div>
              <div className="sv-panel rounded-xl p-3.5">
                <dt className="text-xs text-[#9aa5b5]">Best Avg. Error</dt>
                <dd className="font-mono-num mt-0.5 text-lg font-bold text-[#34d399]">
                  1.61% (Today’s Price)
                </dd>
              </div>
              <div className="sv-panel col-span-2 rounded-xl p-3.5 sm:col-span-1">
                <dt className="text-xs text-[#9aa5b5]">Models Beating Baseline</dt>
                <dd className="font-mono-num mt-0.5 text-lg font-bold text-[#f87171]">
                  0 of 36 tests
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <aside
          aria-label="Real BBCA example: 2 to 3 January 2025"
          className="sv-hero-reveal lg:col-span-6"
        >
          <Glass3DCard accent="neutral" className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h2 className="text-base font-bold text-[#f3f5f7]">
                  Real Example: BBCA on 2 to 3 Jan 2025
                </h2>
                <p className="mt-0.5 text-xs text-[#9aa5b5]">
                  How a 20-day average forecast looked close in price while predicting the wrong direction
                </p>
              </div>

              <div className="inline-flex rounded-lg border border-white/15 bg-black/40 p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('comparison')}
                  className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors ${
                    viewMode === 'comparison'
                      ? 'bg-white/16 text-white'
                      : 'text-[#9aa5b5] hover:text-white'
                  }`}
                >
                  Price &amp; Error Gap
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('anatomy')}
                  className={`min-h-[36px] rounded-md px-3 text-xs font-medium transition-colors ${
                    viewMode === 'anatomy'
                      ? 'bg-white/16 text-white'
                      : 'text-[#9aa5b5] hover:text-white'
                  }`}
                >
                  Error Comparison
                </button>
              </div>
            </div>

            {viewMode === 'comparison' ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-white/10 bg-[#05070a]/75 p-3">
                  <svg
                    viewBox={`0 0 ${geom.w} ${geom.h}`}
                    className="h-auto w-full select-none"
                    role="img"
                    aria-label="Real BBCA trajectory leading to 2 January 2025 and the 3 January divergence between the 20-day average forecast and the actual closing price"
                  >
                    <defs>
                      <linearGradient id="svHeroGapFill" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ef4444" stopOpacity="0.32" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.12" />
                      </linearGradient>
                    </defs>

                    {geom.yTicks.map((tick) => {
                      const ty = geom.toY(tick);
                      return (
                        <g key={tick}>
                          <line
                            x1={geom.padL}
                            x2={geom.w - geom.padR}
                            y1={ty}
                            y2={ty}
                            stroke="rgba(255,255,255,0.08)"
                          />
                          <text
                            x={geom.padL - 8}
                            y={ty + 3.5}
                            textAnchor="end"
                            fill="#8b96a6"
                            fontSize="9.5"
                            fontFamily="IBM Plex Mono"
                          >
                            {tick.toLocaleString()}
                          </text>
                        </g>
                      );
                    })}

                    {/* Clean +/-2% error band around the 3 Jan target column */}
                    <rect
                      x={geom.xOrigin}
                      y={geom.yBandTop}
                      width={geom.xEnd - geom.xOrigin}
                      height={geom.yBandBot - geom.yBandTop}
                      rx="4"
                      fill="rgba(16, 185, 129, 0.08)"
                      stroke="rgba(16, 185, 129, 0.25)"
                      strokeDasharray="3 3"
                    />
                    <text
                      x={geom.xEnd - 8}
                      y={geom.yBandBot - 7}
                      textAnchor="end"
                      fill="#34d399"
                      fontSize="8.5"
                      fontFamily="IBM Plex Mono"
                    >
                      Within +/-2% error band
                    </text>

                    {/* Divergence wedge between forecast and actual */}
                    <polygon
                      points={`${geom.xOrigin},${geom.yOrigin} ${geom.xTarget},${geom.yForecast} ${geom.xTarget},${geom.yTarget}`}
                      fill="url(#svHeroGapFill)"
                    />

                    {/* Real 13-day BBCA close history */}
                    <path
                      d={geom.actualHistoryPath}
                      fill="none"
                      stroke="#94a3b8"
                      strokeWidth="1.8"
                      strokeDasharray="700"
                      className="sv-hero-draw"
                    />

                    {/* Real trailing 20-day average curve */}
                    <path
                      d={geom.ma20HistoryPath}
                      fill="none"
                      stroke="#e5b84b"
                      strokeWidth="1.6"
                      strokeDasharray="4 3"
                      opacity="0.85"
                    />

                    {/* MA20 predicted upward jump vs actual downward drop */}
                    <line
                      x1={geom.xOrigin}
                      y1={geom.yOrigin}
                      x2={geom.xTarget}
                      y2={geom.yForecast}
                      stroke="#f87171"
                      strokeWidth="2.8"
                    />
                    <line
                      x1={geom.xOrigin}
                      y1={geom.yOrigin}
                      x2={geom.xTarget}
                      y2={geom.yTarget}
                      stroke="#10b981"
                      strokeWidth="2.8"
                    />

                    {/* Clean margin-of-error bracket between prediction and actual */}
                    <line
                      x1={geom.xTarget}
                      y1={geom.yForecast}
                      x2={geom.xTarget}
                      y2={geom.yTarget}
                      stroke="#e5b84b"
                      strokeWidth="1.8"
                      strokeDasharray="3 2"
                    />

                    <circle cx={geom.xOrigin} cy={geom.yOrigin} r="4.8" fill="#f3f5f7" stroke="#06080b" strokeWidth="1.5" />
                    <circle cx={geom.xTarget} cy={geom.yForecast} r="5.5" fill="#f87171" stroke="#06080b" strokeWidth="1.5" />
                    <circle cx={geom.xTarget} cy={geom.yTarget} r="5.5" fill="#10b981" stroke="#06080b" strokeWidth="1.5" />

                    {/* Non-overlapping crisp labels */}
                    <rect
                      x={geom.xOrigin - 44}
                      y={geom.yOrigin + 12}
                      width="88"
                      height="18"
                      rx="4"
                      fill="rgba(6, 8, 11, 0.9)"
                      stroke="rgba(255, 255, 255, 0.22)"
                      strokeWidth="0.7"
                    />
                    <text
                      x={geom.xOrigin}
                      y={geom.yOrigin + 24}
                      textAnchor="middle"
                      fill="#f3f5f7"
                      fontSize="9"
                      fontFamily="IBM Plex Mono"
                      fontWeight="600"
                    >
                      2 Jan: 9,023.97
                    </text>

                    <text
                      x={geom.xTarget}
                      y={geom.yForecast - 12}
                      textAnchor="middle"
                      fill="#f87171"
                      fontSize="9.5"
                      fontFamily="IBM Plex Mono"
                      fontWeight="600"
                    >
                      Forecast: 9,108.28 (+0.93%)
                    </text>

                    <text
                      x={geom.xTarget}
                      y={geom.yTarget + 18}
                      textAnchor="middle"
                      fill="#34d399"
                      fontSize="9.5"
                      fontFamily="IBM Plex Mono"
                      fontWeight="600"
                    >
                      Actual: 8,978.39 (-0.51%)
                    </text>

                    <rect
                      x={geom.xTarget + 8}
                      y={(geom.yForecast + geom.yTarget) / 2 - 10}
                      width="90"
                      height="20"
                      rx="4"
                      fill="rgba(6, 8, 11, 0.9)"
                      stroke="rgba(229, 184, 75, 0.55)"
                      strokeWidth="0.8"
                    />
                    <text
                      x={geom.xTarget + 53}
                      y={(geom.yForecast + geom.yTarget) / 2 + 3}
                      textAnchor="middle"
                      fill="#e5b84b"
                      fontSize="9"
                      fontFamily="IBM Plex Mono"
                      fontWeight="600"
                    >
                      Gap: IDR 129.89
                    </text>

                    <text x={geom.padL} y={geom.h - 10} fill="#8a96a6" fontSize="9.5" fontFamily="IBM Plex Mono">
                      Dec 2024 lead-in
                    </text>
                    <text x={geom.xOrigin} y={geom.h - 10} textAnchor="middle" fill="#c8d0dc" fontSize="9.5" fontFamily="IBM Plex Mono">
                      2 Jan
                    </text>
                    <text x={geom.xTarget} y={geom.h - 10} textAnchor="middle" fill="#c8d0dc" fontSize="9.5" fontFamily="IBM Plex Mono">
                      3 Jan
                    </text>

                    {/* Interactive hover hit zones across real days */}
                    {Array.from({ length: leadIn.history.length + 1 }).map((_, idx) => (
                      <rect
                        key={`hero-hit-${idx}`}
                        x={geom.toX(idx) - 14}
                        y={geom.padT}
                        width={28}
                        height={geom.h - geom.padT - geom.padB}
                        fill="transparent"
                        className="cursor-crosshair"
                        onMouseEnter={() => setHoveredStep(idx)}
                        onMouseLeave={() => setHoveredStep(null)}
                      />
                    ))}
                  </svg>

                  {activePoint && (
                    <div className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-white/12 bg-black/50 px-3 py-1.5 font-mono-num text-[11px] text-[#e2e8f0]">
                      <span>{activePoint.label}</span>
                      <span>
                        Price: IDR {activePoint.actual.toFixed(2)} · 20d Avg: IDR {activePoint.ma20.toFixed(2)}
                      </span>
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[#10b981]/30 bg-[#10b981]/10 p-3">
                    <div className="text-xs text-[#b4becb]">Price Gap</div>
                    <div className="font-mono-num mt-0.5 text-xl font-bold text-[#34d399]">
                      {ex.apePct}% off
                    </div>
                    <div className="mt-0.5 text-xs text-[#d3dbe6]">Looks accurate at a glance</div>
                  </div>

                  <div className="rounded-xl border border-[#ef4444]/35 bg-[#ef4444]/10 p-3">
                    <div className="text-xs text-[#b4becb]">Direction Call</div>
                    <div className="font-mono-num mt-0.5 text-xl font-bold text-[#f87171]">
                      Wrong way
                    </div>
                    <div className="mt-0.5 text-xs text-[#d3dbe6]">Predicted +0.93%, fell -0.51%</div>
                  </div>
                </div>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 space-y-3"
              >
                <div className="rounded-xl border border-white/10 bg-black/40 p-4">
                  <div className="flex items-center justify-between text-xs text-[#c8d0dc]">
                    <span>Today’s Price Baseline (Hold IDR 9,023.97)</span>
                    <span className="font-mono-num font-semibold text-[#34d399]">
                      Error: IDR {ex.persistenceErrorIdr}
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-[35%] rounded-full bg-[#10b981]" />
                  </div>
                </div>

                <div className="rounded-xl border border-white/10 bg-black/40 p-4">
                  <div className="flex items-center justify-between text-xs text-[#c8d0dc]">
                    <span>20-Day Average Forecast (IDR 9,108.28)</span>
                    <span className="font-mono-num font-semibold text-[#f87171]">
                      Error: IDR {ex.ma20ErrorIdr}
                    </span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-full rounded-full bg-[#ef4444]" />
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[#b4becb]">
                  On this day, the 20-day moving average produced 2.85x more price error than simply holding yesterday’s price, while predicting an upward bounce right before a drop.
                </p>
              </motion.div>
            )}

            <p className="mt-4 border-t border-white/10 pt-3 text-xs leading-relaxed text-[#9aa5b5]">
              Source: BBCA.JK real daily prices (Dec 2024 to 3 Jan 2025). This was the first case in the 2025 test period where a 20-day average landed within 2% of the price yet called the wrong direction.
            </p>
          </Glass3DCard>
        </aside>
      </div>
    </section>
  );
}
