import { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { PRECISION_DIRECTION_TABLE } from '../data/paperData';
import { Glass3DCard } from './Glass3DCard';

gsap.registerPlugin(ScrollTrigger);

type ThresholdKey = 'ape1' | 'ape2' | 'ape5';

const THRESHOLDS: Array<{ key: ThresholdKey; label: string; pctVal: number }> = [
  { key: 'ape1', label: 'APE <= 1%', pctVal: 1 },
  { key: 'ape2', label: 'APE <= 2%', pctVal: 2 },
  { key: 'ape5', label: 'APE <= 5%', pctVal: 5 },
];

export function PrecisionDiagnosticSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [threshold, setThreshold] = useState<ThresholdKey>('ape2');

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('.sv-diag-reveal', {
        y: 20,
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

  const ma20Row = PRECISION_DIRECTION_TABLE.find((r) => r.model === 'MA20')!;
  const activeMa20 = ma20Row[threshold];
  const activeThresholdObj = THRESHOLDS.find((t) => t.key === threshold)!;

  return (
    <section
      id="diagnostics"
      ref={sectionRef}
      className="border-b border-white/10 bg-[#07080a] py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          <div className="sv-diag-reveal lg:col-span-5">
            <p className="font-mono-num text-xs font-semibold text-[#f87171]">
              SECTION 03 · PRECISION-DIRECTION DIAGNOSTIC
            </p>
            <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#f3f5f7] sm:text-4xl">
              Accurate-looking price forecasts still point the wrong way
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-[#b4becb] sm:text-base">
              Across 1,302 original one-session stock-days, filtering to close forecasts within 1%, 2%, or 5% APE reveals frequent directional misses. Even inside strict proximity bands, investors trading the implied direction take the wrong side.
            </p>

            {/* Geometric Quadrant Visual Explaining the Precision-Direction Trap */}
            <div className="sv-panel mt-5 rounded-xl p-4">
              <div className="mb-2 flex items-center justify-between text-xs text-[#9aa5b5]">
                <span>Why {activeThresholdObj.label} Catches Wrong-Sign Moves</span>
                <span className="font-mono-num text-[#f87171]">Opposite Quadrants</span>
              </div>
              <svg
                viewBox="0 0 360 170"
                className="h-auto w-full select-none"
                role="img"
                aria-label="Quadrant diagram showing how close APE tolerance bands cut diagonally across opposite-direction forecast quadrants"
              >
                {/* Quadrant shading: Top-Left and Bottom-Right are opposite sign (WRONG) */}
                <rect x="30" y="14" width="150" height="68" fill="rgba(239,68,68,0.12)" />
                <rect x="180" y="82" width="150" height="68" fill="rgba(239,68,68,0.12)" />
                <rect x="180" y="14" width="150" height="68" fill="rgba(16,185,129,0.08)" />
                <rect x="30" y="82" width="150" height="68" fill="rgba(16,185,129,0.08)" />

                {/* Diagonal APE band around Actual == Predicted */}
                {(() => {
                  const bandW = 10 + activeThresholdObj.pctVal * 3.8;
                  return (
                    <polygon
                      points={`30,${150 - bandW} ${30 + bandW},150 330,${14 + bandW} ${330 - bandW},14`}
                      fill="rgba(229,184,75,0.2)"
                      stroke="#e5b84b"
                      strokeWidth="1.2"
                      strokeDasharray="3 3"
                    />
                  );
                })()}

                <line x1="30" y1="82" x2="330" y2="82" stroke="rgba(255,255,255,0.28)" />
                <line x1="180" y1="14" x2="180" y2="150" stroke="rgba(255,255,255,0.28)" />
                <line x1="30" y1="150" x2="330" y2="14" stroke="#34d399" strokeWidth="1.5" />

                <text x="105" y="42" textAnchor="middle" fill="#f87171" fontSize="9.5" fontFamily="IBM Plex Mono">
                  Pred + / Actual -
                </text>
                <text x="255" y="122" textAnchor="middle" fill="#f87171" fontSize="9.5" fontFamily="IBM Plex Mono">
                  Pred - / Actual +
                </text>
                <text x="190" y="30" textAnchor="start" fill="#34d399" fontSize="9.5" fontFamily="IBM Plex Mono">
                  Aligned (+/+)
                </text>
                <text x="40" y="98" textAnchor="start" fill="#34d399" fontSize="9.5" fontFamily="IBM Plex Mono">
                  Aligned (-/-)
                </text>
                <text x="180" y="164" textAnchor="middle" fill="#9aa5b5" fontSize="9" fontFamily="IBM Plex Mono">
                  Actual Move (left: down, right: up) · Band: {activeThresholdObj.label}
                </text>
              </svg>
            </div>

            <div className="mt-5 rounded-xl border border-[#ef4444]/35 bg-[#ef4444]/10 p-5">
              <div className="text-xs font-medium text-[#fca5a5]">
                MA20 Wrong-Direction Rate ({activeThresholdObj.label})
              </div>
              <div className="font-mono-num mt-1 text-4xl font-extrabold text-[#f87171]">
                {activeMa20.pct.toFixed(1)}%
              </div>
              <div className="font-mono-num mt-1 text-sm text-[#e2e8f0]">
                {activeMa20.wrong} wrong-direction calls out of {activeMa20.total} close forecasts
              </div>
            </div>
          </div>

          <div className="sv-diag-reveal lg:col-span-7">
            <Glass3DCard accent="crimson" interactiveTilt={false} className="p-5 sm:p-6">
              <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-5 sm:flex-row sm:items-center">
                <div>
                  <h3 className="text-base font-bold text-[#f3f5f7]">
                    Wrong Direction Among Close Forecasts (Pooled Across Banks)
                  </h3>
                  <p className="mt-0.5 text-xs text-[#9aa5b5]">
                    Select an APE cutoff to inspect how often each rule misses direction.
                  </p>
                </div>

                <div className="inline-flex rounded-lg border border-white/15 bg-[#07080a] p-1">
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

              <div className="mt-6 space-y-5">
                {PRECISION_DIRECTION_TABLE.map((row) => {
                  const stat = row[threshold];
                  const rightPct = Number((100 - stat.pct).toFixed(1));
                  return (
                    <div key={row.model} className="space-y-2">
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                        <span className="font-semibold text-[#f3f5f7]">{row.label}</span>
                        <span className="font-mono-num text-[#d3dbe6]">
                          <strong className="text-[#f87171]">
                            {stat.wrong}/{stat.total} ({stat.pct.toFixed(1)}%)
                          </strong>{' '}
                          wrong direction · {rightPct}% aligned
                        </span>
                      </div>

                      <div className="flex h-4 w-full overflow-hidden rounded-full bg-[#07080a] border border-white/10">
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${stat.pct}%` }}
                          transition={{ duration: 0.45, ease: 'easeOut' }}
                          className="h-full bg-gradient-to-r from-[#dc2626] to-[#f87171]"
                          title={`Wrong direction: ${stat.pct}%`}
                        />
                        <motion.div
                          initial={{ width: 0 }}
                          animate={{ width: `${rightPct}%` }}
                          transition={{ duration: 0.45, ease: 'easeOut' }}
                          className="h-full bg-gradient-to-r from-[#059669] to-[#34d399]"
                          title={`Aligned direction: ${rightPct}%`}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="mt-6 overflow-x-auto border-t border-white/10 pt-5">
                <table className="w-full min-w-[480px] border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[#9aa5b5]">
                      <th className="py-2 pr-3 font-semibold">Model</th>
                      <th className="px-2 py-2 font-semibold">APE &lt;= 1%</th>
                      <th className="px-2 py-2 font-semibold">APE &lt;= 2%</th>
                      <th className="pl-2 py-2 font-semibold">APE &lt;= 5%</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/8 font-mono-num">
                    {PRECISION_DIRECTION_TABLE.map((row) => (
                      <tr key={`${row.model}-summary`}>
                        <td className="py-2.5 pr-3 font-sans font-semibold text-[#f3f5f7]">
                          {row.label}
                        </td>
                        <td className="px-2 py-2.5 text-[#d3dbe6]">
                          {row.ape1.wrong}/{row.ape1.total} ({row.ape1.pct}%)
                        </td>
                        <td className="px-2 py-2.5 font-semibold text-[#f87171]">
                          {row.ape2.wrong}/{row.ape2.total} ({row.ape2.pct}%)
                        </td>
                        <td className="pl-2 py-2.5 text-[#d3dbe6]">
                          {row.ape5.wrong}/{row.ape5.total} ({row.ape5.pct}%)
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </Glass3DCard>
          </div>
        </div>
      </div>
    </section>
  );
}
