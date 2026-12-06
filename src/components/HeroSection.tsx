import { useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import { PAPER_META, WORKED_EXAMPLE_BBCA } from '../data/paperData';
import { Glass3DCard } from './Glass3DCard';

interface HeroSectionProps {
  onOpenLab: () => void;
  onOpenRecord: () => void;
}

export function HeroSection({ onOpenLab, onOpenRecord }: HeroSectionProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const [viewMode, setViewMode] = useState<'comparison' | 'anatomy'>('comparison');
  const [hoveredNode, setHoveredNode] = useState<'origin' | 'forecast' | 'observed' | null>(null);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !heroRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('.sv-hero-reveal', {
        y: 20,
        opacity: 0,
        duration: 0.65,
        stagger: 0.08,
        ease: 'power2.out',
      });

      gsap.fromTo(
        '.sv-hero-draw',
        { strokeDashoffset: 240 },
        { strokeDashoffset: 0, duration: 0.9, delay: 0.3, stagger: 0.14, ease: 'power2.out' }
      );
    }, heroRef);

    return () => ctx.revert();
  }, []);

  const ex = WORKED_EXAMPLE_BBCA;

  // Map IDR 8820..9200 into SVG y coordinates (22..182) for accurate proportional geometry.
  const yMin = 8820;
  const yMax = 9200;
  const toY = (price: number) => 182 - ((price - yMin) / (yMax - yMin)) * 160;
  const yOrigin = toY(ex.originPriceIdr);
  const yForecast = toY(ex.ma20ForecastIdr);
  const yObserved = toY(ex.observedCloseIdr);
  const yApeTop = toY(ex.observedCloseIdr * 1.02);
  const yApeBot = toY(ex.observedCloseIdr * 0.98);

  return (
    <section
      id="top"
      ref={heroRef}
      className="relative border-b border-white/10 bg-[#07080a] py-12 sm:py-16 lg:py-20"
    >
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-4 sm:px-6 lg:grid-cols-12 lg:items-start lg:gap-10 lg:px-8">
        <div className="lg:col-span-6">
          <p className="sv-hero-reveal font-mono-num text-xs font-medium text-[#10b981]">
            {PAPER_META.institution} · {PAPER_META.sampleSpan}
          </p>

          <h1 className="sv-hero-reveal mt-3 text-3xl font-extrabold tracking-tight text-[#f3f5f7] sm:text-5xl sm:leading-[1.08]">
            Price proximity is not predictive skill.
          </h1>

          <p className="sv-hero-reveal mt-4 max-w-2xl text-base leading-relaxed text-[#b4becb] sm:text-lg">
            {PAPER_META.shortTitle}: {PAPER_META.fullTitle}. Across{' '}
            <span className="font-mono-num font-semibold text-[#f3f5f7]">
              {PAPER_META.totalRecords.toLocaleString()}
            </span>{' '}
            daily records for BBCA, BBRI, and BMRI, holding the last close constant yields a{' '}
            <span className="font-mono-num font-semibold text-[#34d399]">1.61%</span> mean one-session MAPE,
            while MA20 (<span className="font-mono-num text-[#f87171]">3.89%</span>), LR60 (
            <span className="font-mono-num text-[#f87171]">4.42%</span>), and MA50 (
            <span className="font-mono-num text-[#f87171]">5.72%</span>) lag behind.
          </p>

          <div className="sv-hero-reveal mt-6 flex flex-wrap gap-3">
            <button
              type="button"
              onClick={onOpenLab}
              className="min-h-[44px] rounded-md bg-[#10b981] px-5 py-2.5 text-sm font-semibold text-[#04130d] transition-colors hover:bg-[#34d399]"
            >
              Open Interactive Model Lab
            </button>
            <button
              type="button"
              onClick={onOpenRecord}
              className="min-h-[44px] rounded-md border border-white/20 bg-[#0e1116] px-5 py-2.5 text-sm font-semibold text-[#f3f5f7] transition-colors hover:border-white/35 hover:bg-[#161b24]"
            >
              Inspect Empirical Record
            </button>
          </div>

          <div className="sv-hero-reveal mt-8 border-t border-white/10 pt-5">
            <h2 className="text-xs font-semibold text-[#9aa5b5]">Research Authors</h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#d3dbe6]">
              {PAPER_META.authors.join(' · ')}
            </p>
            <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
              <div className="sv-panel rounded-lg p-3">
                <dt className="text-[11px] text-[#9aa5b5]">Original Test Targets</dt>
                <dd className="font-mono-num mt-0.5 text-base font-bold text-[#f3f5f7]">
                  1,302 stock-days
                </dd>
              </div>
              <div className="sv-panel rounded-lg p-3">
                <dt className="text-[11px] text-[#9aa5b5]">Matched Extension</dt>
                <dd className="font-mono-num mt-0.5 text-base font-bold text-[#f3f5f7]">
                  3,735 obs (1, 5, 20d)
                </dd>
              </div>
              <div className="sv-panel col-span-2 rounded-lg p-3 sm:col-span-1">
                <dt className="text-[11px] text-[#9aa5b5]">Holm Significantly Better</dt>
                <dd className="font-mono-num mt-0.5 text-base font-bold text-[#f87171]">
                  0 of 36 tests
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <aside
          aria-label="Worked example preview: BBCA 2 to 3 January 2025"
          className="sv-hero-reveal lg:col-span-6"
        >
          <Glass3DCard accent="neutral" className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
              <div>
                <span className="font-mono-num text-xs font-semibold text-[#e5b84b]">
                  WORKED EXAMPLE · {ex.stock} (2 TO 3 JAN 2025)
                </span>
                <h2 className="mt-0.5 text-base font-bold text-[#f3f5f7]">
                  Precision Illusion vs Directional Divergence
                </h2>
              </div>

              <div className="inline-flex rounded-md border border-white/15 bg-[#07080a] p-0.5">
                <button
                  type="button"
                  onClick={() => setViewMode('comparison')}
                  className={`min-h-[36px] rounded px-2.5 text-xs font-medium transition-colors ${
                    viewMode === 'comparison'
                      ? 'bg-white/14 text-white'
                      : 'text-[#9aa5b5] hover:text-white'
                  }`}
                >
                  Fan & Trajectory
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('anatomy')}
                  className={`min-h-[36px] rounded px-2.5 text-xs font-medium transition-colors ${
                    viewMode === 'anatomy'
                      ? 'bg-white/14 text-white'
                      : 'text-[#9aa5b5] hover:text-white'
                  }`}
                >
                  Loss Breakdown
                </button>
              </div>
            </div>

            {viewMode === 'comparison' ? (
              <div className="mt-4 space-y-4">
                <div className="relative rounded-xl border border-white/10 bg-[#07080a]/90 p-3">
                  <svg
                    viewBox="0 0 460 220"
                    className="h-auto w-full select-none"
                    role="img"
                    aria-label="BBCA worked example chart showing MA20 forecast at IDR 9,108.28 falling inside the 2 percent APE zone around observed IDR 8,978.39 despite predicting the wrong direction"
                  >
                    <defs>
                      <linearGradient id="svHeroApeCone" x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#10b981" stopOpacity="0.04" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0.16" />
                      </linearGradient>
                      <linearGradient id="svHeroRedFan" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#ef4444" stopOpacity="0.24" />
                        <stop offset="100%" stopColor="#ef4444" stopOpacity="0.02" />
                      </linearGradient>
                    </defs>

                    {[8850, 8950, 9050, 9150].map((tick) => {
                      const ty = toY(tick);
                      return (
                        <g key={tick}>
                          <line
                            x1="54"
                            x2="444"
                            y1={ty}
                            y2={ty}
                            stroke="rgba(255,255,255,0.08)"
                          />
                          <text
                            x="48"
                            y={ty + 3.5}
                            textAnchor="end"
                            fill="#8a96a6"
                            fontSize="9.5"
                            fontFamily="IBM Plex Mono"
                          >
                            {tick}
                          </text>
                        </g>
                      );
                    })}

                    {/* +/-2% APE proximity tolerance cone fanning from origin to target session */}
                    <polygon
                      points={`112,${yOrigin} 290,${yApeTop} 444,${yApeTop} 444,${yApeBot} 290,${yApeBot}`}
                      fill="url(#svHeroApeCone)"
                    />
                    <text x="438" y={yApeBot - 8} textAnchor="end" fill="#34d399" fontSize="9" fontFamily="IBM Plex Mono">
                      +/-2% APE Tolerance Band
                    </text>

                    {/* Divergence wedge between wrong-direction MA20 forecast and actual move */}
                    <polygon
                      points={`112,${yOrigin} 290,${yForecast} 290,${yObserved}`}
                      fill="url(#svHeroRedFan)"
                    />

                    {/* Persistence flat reference */}
                    <line
                      x1="60"
                      y1={yOrigin}
                      x2="444"
                      y2={yOrigin}
                      stroke="rgba(255,255,255,0.28)"
                      strokeDasharray="4 4"
                    />

                    {/* MA20 upward miss vector */}
                    <line
                      x1="112"
                      y1={yOrigin}
                      x2="290"
                      y2={yForecast}
                      stroke="#f87171"
                      strokeWidth="2.8"
                      strokeDasharray="240"
                      className="sv-hero-draw"
                    />

                    {/* Actual downward observed vector */}
                    <line
                      x1="112"
                      y1={yOrigin}
                      x2="290"
                      y2={yObserved}
                      stroke="#10b981"
                      strokeWidth="2.8"
                      strokeDasharray="240"
                      className="sv-hero-draw"
                    />

                    {/* Gap indicator at target session */}
                    <line
                      x1="290"
                      y1={yForecast}
                      x2="290"
                      y2={yObserved}
                      stroke="#e5b84b"
                      strokeWidth="1.6"
                      strokeDasharray="3 3"
                    />

                    {/* Origin node */}
                    <circle
                      cx="112"
                      cy={yOrigin}
                      r={hoveredNode === 'origin' ? 7 : 5.5}
                      fill="#f3f5f7"
                      stroke="#07080a"
                      strokeWidth="1.5"
                      onMouseEnter={() => setHoveredNode('origin')}
                      onMouseLeave={() => setHoveredNode(null)}
                      className="cursor-pointer"
                    />
                    <text x="62" y={yOrigin - 18} fill="#9aa5b5" fontSize="9.5" fontFamily="IBM Plex Mono">
                      2 Jan Origin
                    </text>
                    <text x="62" y={yOrigin - 7} fill="#f3f5f7" fontSize="10" fontFamily="IBM Plex Mono" fontWeight="600">
                      9,023.97
                    </text>

                    {/* MA20 forecast node */}
                    <circle
                      cx="290"
                      cy={yForecast}
                      r={hoveredNode === 'forecast' ? 7.5 : 6}
                      fill="#f87171"
                      stroke="#07080a"
                      strokeWidth="1.5"
                      onMouseEnter={() => setHoveredNode('forecast')}
                      onMouseLeave={() => setHoveredNode(null)}
                      className="cursor-pointer"
                    />
                    <text x="290" y={yForecast - 12} textAnchor="middle" fill="#f87171" fontSize="10" fontFamily="IBM Plex Mono" fontWeight="600">
                      MA20: 9,108.28 (+0.93%)
                    </text>

                    {/* Observed node */}
                    <circle
                      cx="290"
                      cy={yObserved}
                      r={hoveredNode === 'observed' ? 7.5 : 6}
                      fill="#10b981"
                      stroke="#07080a"
                      strokeWidth="1.5"
                      onMouseEnter={() => setHoveredNode('observed')}
                      onMouseLeave={() => setHoveredNode(null)}
                      className="cursor-pointer"
                    />
                    <text x="290" y={yObserved + 18} textAnchor="middle" fill="#34d399" fontSize="10" fontFamily="IBM Plex Mono" fontWeight="600">
                      Actual: 8,978.39 (-0.51%)
                    </text>

                    {/* Gap label placed safely to the right of target vertical line */}
                    <text x="302" y={(yForecast + yObserved) / 2 - 4} fill="#e5b84b" fontSize="10" fontFamily="IBM Plex Mono" fontWeight="600">
                      1.45% APE
                    </text>
                    <text x="302" y={(yForecast + yObserved) / 2 + 9} fill="#e5b84b" fontSize="9.5" fontFamily="IBM Plex Mono">
                      (IDR 129.89 gap)
                    </text>

                    {/* Bottom axis labels */}
                    <text x="112" y="210" textAnchor="middle" fill="#8a96a6" fontSize="9.5" fontFamily="IBM Plex Mono">
                      t (2 Jan 2025)
                    </text>
                    <text x="290" y="210" textAnchor="middle" fill="#8a96a6" fontSize="9.5" fontFamily="IBM Plex Mono">
                      t+1 (3 Jan 2025)
                    </text>
                  </svg>

                  {hoveredNode && (
                    <div className="mt-2 rounded-md border border-white/15 bg-[#0e1116] px-3 py-2 font-mono-num text-xs text-[#f3f5f7]">
                      {hoveredNode === 'origin' &&
                        'Origin Adjusted Close (2 Jan 2025): IDR 9,023.97 (Persistence baseline)'}
                      {hoveredNode === 'forecast' &&
                        'MA20 Forecast (3 Jan 2025): IDR 9,108.28 (+0.93% predicted, APE 1.45%)'}
                      {hoveredNode === 'observed' &&
                        'Observed Close (3 Jan 2025): IDR 8,978.39 (-0.51% actual, opposite direction)'}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-lg border border-[#10b981]/30 bg-[#10b981]/10 p-3">
                    <div className="text-xs text-[#9aa5b5]">Apparent Price Error</div>
                    <div className="font-mono-num mt-1 text-xl font-bold text-[#34d399]">
                      {ex.apePct}% APE
                    </div>
                    <div className="mt-0.5 text-xs text-[#c8d0dc]">Inside &lt;= 2% proximity band</div>
                  </div>

                  <div className="rounded-lg border border-[#ef4444]/35 bg-[#ef4444]/10 p-3">
                    <div className="text-xs text-[#9aa5b5]">Directional Signal</div>
                    <div className="font-mono-num mt-1 text-xl font-bold text-[#f87171]">
                      WRONG SIDE
                    </div>
                    <div className="mt-0.5 text-xs text-[#c8d0dc]">Called +0.93%, fell -0.51%</div>
                  </div>
                </div>
              </div>
            ) : (
              <motion.div
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-4 space-y-3"
              >
                <div className="rounded-lg border border-white/10 bg-[#07080a] p-3.5">
                  <div className="flex items-center justify-between text-xs text-[#9aa5b5]">
                    <span>Persistence (Hold IDR 9,023.97)</span>
                    <span className="font-mono-num font-semibold text-[#34d399]">IDR {ex.persistenceErrorIdr}</span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-[35%] rounded-full bg-[#10b981]" />
                  </div>
                </div>

                <div className="rounded-lg border border-white/10 bg-[#07080a] p-3.5">
                  <div className="flex items-center justify-between text-xs text-[#9aa5b5]">
                    <span>MA20 (Forecast IDR 9,108.28)</span>
                    <span className="font-mono-num font-semibold text-[#f87171]">IDR {ex.ma20ErrorIdr}</span>
                  </div>
                  <div className="mt-2 h-2.5 w-full overflow-hidden rounded-full bg-white/10">
                    <div className="h-full w-full rounded-full bg-[#ef4444]" />
                  </div>
                </div>

                <p className="text-xs leading-relaxed text-[#b4becb]">
                  On this session, MA20 incurred 2.85x the absolute error of persistence while predicting an upward move on a down day.
                </p>
              </motion.div>
            )}

            <p className="mt-4 border-t border-white/10 pt-3 text-xs leading-relaxed text-[#9aa5b5]">
              {ex.note}
            </p>
          </Glass3DCard>
        </aside>
      </div>
    </section>
  );
}
