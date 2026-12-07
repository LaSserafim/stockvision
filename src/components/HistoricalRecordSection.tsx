import { useEffect, useMemo, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import historicalMarketData from '../data/historicalMarketData.json';
import type { PriceRow } from '../engine/forecastEngine';
import {
  ANNUAL_STRATIFICATION_MAPE,
  CHRONOLOGICAL_PARTITIONS,
  DIRECTIONAL_ACCURACY_BY_STOCK,
  DIRECTIONAL_SUMMARY,
  DRAWDOWN_STRESS_COUNTS,
  DRAWDOWN_STRESS_SKILL,
  HOLM_CORRECTION_SUMMARY,
  HORIZON_EXTENSION_MAPE,
  HORIZON_RELATIVE_MAE_SKILL,
  ORIGINAL_ONE_SESSION_MAPE,
  PAIRED_LOSS_DIFFERENCES,
  type ModelId,
  type StockTicker,
} from '../data/paperData';
import { Glass3DCard } from './Glass3DCard';

gsap.registerPlugin(ScrollTrigger);

const MARKET_SERIES = historicalMarketData as Record<StockTicker, PriceRow[]>;

type RecordTab = 'price-history' | 'one-session' | 'bootstrap' | 'horizons' | 'stress';

const TABS: Array<{ id: RecordTab; label: string }> = [
  { id: 'one-session', label: '1-Session Benchmark' },
  { id: 'price-history', label: 'Price History (2022-2026)' },
  { id: 'bootstrap', label: 'Paired Bootstrap CIs' },
  { id: 'horizons', label: 'Horizons (1, 5, 20d)' },
  { id: 'stress', label: '2026 Decline & Stress' },
];

const MODEL_PALETTE: Record<ModelId, string> = {
  Persistence: '#10b981',
  Drift60: '#7f8ea3',
  MA20: '#e5b84b',
  LR60: '#f87171',
  MA50: '#dc2626',
};

export function HistoricalRecordSection() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const [activeTab, setActiveTab] = useState<RecordTab>('one-session');
  const [hoveredStock, setHoveredStock] = useState<StockTicker | 'mean'>('mean');
  const [hoveredModel, setHoveredModel] = useState<ModelId | null>(null);
  const [hoveredCiIdx, setHoveredCiIdx] = useState<number | null>(null);
  const [fanFocusModel, setFanFocusModel] = useState<Exclude<ModelId, 'Persistence'>>('MA20');
  const [historyInspectIdx, setHistoryInspectIdx] = useState<number>(MARKET_SERIES.BBCA.length - 1);

  const indexedHistory = useMemo(() => {
    const tickers: StockTicker[] = ['BBCA', 'BBRI', 'BMRI'];
    const len = MARKET_SERIES.BBCA.length;
    const base: Record<StockTicker, number> = {
      BBCA: MARKET_SERIES.BBCA[0].adjClose,
      BBRI: MARKET_SERIES.BBRI[0].adjClose,
      BMRI: MARKET_SERIES.BMRI[0].adjClose,
    };
    const w = 820;
    const h = 260;
    const padL = 52;
    const padR = 16;
    const padT = 18;
    const padB = 28;

    let maxIdx = 120;
    let minIdx = 90;
    const seriesIdx: Record<StockTicker, number[]> = { BBCA: [], BBRI: [], BMRI: [] };
    for (const tk of tickers) {
      seriesIdx[tk] = MARKET_SERIES[tk].map((r) => {
        const val = (r.adjClose / base[tk]) * 100;
        if (val > maxIdx) maxIdx = val;
        if (val < minIdx) minIdx = val;
        return val;
      });
    }
    const yMin = Math.floor(minIdx / 10) * 10 - 5;
    const yMax = Math.ceil(maxIdx / 10) * 10 + 10;
    const toX = (i: number) => padL + (i / (len - 1)) * (w - padL - padR);
    const toY = (v: number) => padT + (1 - (v - yMin) / (yMax - yMin)) * (h - padT - padB);

    const buildPath = (tk: StockTicker) =>
      seriesIdx[tk]
        .filter((_, idx) => idx % 2 === 0 || idx === len - 1)
        .map((v, idx, arr) => {
          const origIdx = idx === arr.length - 1 ? len - 1 : idx * 2;
          return `${idx === 0 ? 'M' : 'L'} ${toX(origIdx).toFixed(1)} ${toY(v).toFixed(1)}`;
        })
        .join(' ');

    const idx2026Start = MARKET_SERIES.BBCA.findIndex((r) => r.date >= '2026-01-01');
    return {
      len,
      w,
      h,
      padL,
      padR,
      padT,
      padB,
      toX,
      toY,
      yTicks: [100, 150, 200, 250].filter((v) => v >= yMin && v <= yMax),
      paths: {
        BBCA: buildPath('BBCA'),
        BBRI: buildPath('BBRI'),
        BMRI: buildPath('BMRI'),
      },
      seriesIdx,
      x2026: idx2026Start >= 0 ? toX(idx2026Start) : toX(len - 200),
    };
  }, []);

  useEffect(() => {
    const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      gsap.from('.sv-partition-item', {
        y: 16,
        opacity: 0,
        duration: 0.5,
        stagger: 0.08,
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

  // Multi-stock SVG grouped bar geometry for Tab 1.
  const groups: Array<{ key: StockTicker | 'mean'; label: string }> = [
    { key: 'BBCA', label: 'BBCA' },
    { key: 'BBRI', label: 'BBRI' },
    { key: 'BMRI', label: 'BMRI' },
    { key: 'mean', label: 'Equal Mean' },
  ];

  const fanPersist = HORIZON_EXTENSION_MAPE.find((m) => m.model === 'Persistence')!;
  const fanFocus = HORIZON_EXTENSION_MAPE.find((m) => m.model === fanFocusModel)!;

  return (
    <section
      id="empirical-record"
      ref={sectionRef}
      className="relative z-10 border-b border-white/10 py-16 sm:py-24"
    >
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <h2 className="text-2xl font-bold tracking-tight text-[#f3f5f7] sm:text-4xl">
            Historical Evidence (Jan 2022 to Oct 2026)
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-[#c6d0dd] sm:text-base">
            Every figure below comes directly from 3,468 real daily records for BBCA, BBRI, and BMRI, comparing 434 next-day test results and 415 matched multi-day horizons (1, 5, and 20 trading days ahead).
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {CHRONOLOGICAL_PARTITIONS.map((part, idx) => (
            <div key={part.phase} className="sv-partition-item sv-panel rounded-xl p-4">
              <span className="font-mono-num text-xs font-semibold text-[#34d399]">
                Phase {idx + 1}: {part.phase}
              </span>
              <div className="font-mono-num mt-1.5 text-sm font-bold text-[#f3f5f7]">{part.dates}</div>
              <p className="mt-1 text-xs leading-relaxed text-[#b4becb]">{part.role}</p>
            </div>
          ))}
        </div>

        <div className="mt-10">
          <div
            role="tablist"
            aria-label="Empirical results views"
            className="flex flex-wrap gap-2 border-b border-white/10 pb-3"
          >
            {TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setActiveTab(tab.id)}
                  className={`relative min-h-[44px] rounded-md px-4 text-sm font-semibold transition-colors ${
                    active ? 'text-[#04130d]' : 'bg-[#0e1116] text-[#c8d0dc] hover:text-white'
                  }`}
                >
                  {active && (
                    <motion.span
                      layoutId="record-tab-pill"
                      className="absolute inset-0 rounded-md bg-[#10b981]"
                      transition={{ type: 'spring', stiffness: 360, damping: 32 }}
                    />
                  )}
                  <span className="relative z-10">{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="mt-6">
            <AnimatePresence mode="wait">
              {activeTab === 'price-history' && (
                <motion.div
                  key="tab-price-history"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                >
                  <Glass3DCard interactiveTilt={false} className="p-5 sm:p-6">
                    <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-4 sm:flex-row sm:items-center">
                      <div>
                        <h3 className="text-base font-bold text-[#f3f5f7]">
                          5-Year Banking Stock Prices (Jan 2022 to Oct 2026)
                        </h3>
                        <p className="mt-0.5 text-xs text-[#9aa5b5]">
                          All 1,156 trading days per bank, scaled to 100 on 3 Jan 2022. Shaded region shows the 2026 market decline.
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-3 font-mono-num text-xs">
                        <span className="inline-flex items-center gap-1.5 text-[#34d399]">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#10b981]" /> BBCA
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[#93c5fd]">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#60a5fa]" /> BBRI
                        </span>
                        <span className="inline-flex items-center gap-1.5 text-[#e5b84b]">
                          <span className="h-2.5 w-2.5 rounded-full bg-[#e5b84b]" /> BMRI
                        </span>
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
                      <div className="rounded-xl border border-white/10 bg-[#07080a]/90 p-3 lg:col-span-9">
                        <svg
                          viewBox={`0 0 ${indexedHistory.w} ${indexedHistory.h}`}
                          className="h-auto w-full select-none"
                          role="img"
                          aria-label="Indexed adjusted close price history for BBCA, BBRI, and BMRI from January 2022 to October 2026"
                        >
                          <rect
                            x={indexedHistory.x2026}
                            y={indexedHistory.padT}
                            width={indexedHistory.w - indexedHistory.padR - indexedHistory.x2026}
                            height={indexedHistory.h - indexedHistory.padT - indexedHistory.padB}
                            fill="rgba(229, 184, 75, 0.08)"
                          />
                          {indexedHistory.yTicks.map((val) => {
                            const y = indexedHistory.toY(val);
                            return (
                              <g key={`hist-y-${val}`}>
                                <line
                                  x1={indexedHistory.padL}
                                  x2={indexedHistory.w - indexedHistory.padR}
                                  y1={y}
                                  y2={y}
                                  stroke={val === 100 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.08)'}
                                  strokeDasharray={val === 100 ? '4 4' : undefined}
                                />
                                <text
                                  x={indexedHistory.padL - 8}
                                  y={y + 3.5}
                                  textAnchor="end"
                                  fill="#8b96a6"
                                  fontSize="9.5"
                                  fontFamily="IBM Plex Mono"
                                >
                                  {val}
                                </text>
                              </g>
                            );
                          })}

                          <path d={indexedHistory.paths.BMRI} fill="none" stroke="#e5b84b" strokeWidth="1.9" />
                          <path d={indexedHistory.paths.BBRI} fill="none" stroke="#60a5fa" strokeWidth="1.9" />
                          <path d={indexedHistory.paths.BBCA} fill="none" stroke="#10b981" strokeWidth="2.0" />

                          <line
                            x1={indexedHistory.toX(historyInspectIdx)}
                            x2={indexedHistory.toX(historyInspectIdx)}
                            y1={indexedHistory.padT}
                            y2={indexedHistory.h - indexedHistory.padB}
                            stroke="#f3f5f7"
                            strokeWidth="1"
                            strokeDasharray="3 3"
                          />

                          {['2022', '2023', '2024', '2025', '2026'].map((yr) => {
                            const idx = MARKET_SERIES.BBCA.findIndex((r) => r.date.startsWith(yr));
                            if (idx < 0) return null;
                            return (
                              <text
                                key={yr}
                                x={indexedHistory.toX(idx)}
                                y={indexedHistory.h - 8}
                                textAnchor="middle"
                                fill="#9aa5b5"
                                fontSize="10"
                                fontFamily="IBM Plex Mono"
                              >
                                {yr}
                              </text>
                            );
                          })}

                          {Array.from({ length: 116 }).map((_, bin) => {
                            const targetIdx = Math.min(
                              indexedHistory.len - 1,
                              Math.round((bin / 115) * (indexedHistory.len - 1))
                            );
                            const binW = (indexedHistory.w - indexedHistory.padL - indexedHistory.padR) / 116;
                            return (
                              <rect
                                key={`hist-hit-${bin}`}
                                x={indexedHistory.padL + bin * binW}
                                y={indexedHistory.padT}
                                width={binW + 1}
                                height={indexedHistory.h - indexedHistory.padT - indexedHistory.padB}
                                fill="transparent"
                                className="cursor-crosshair"
                                onMouseEnter={() => setHistoryInspectIdx(targetIdx)}
                                onClick={() => setHistoryInspectIdx(targetIdx)}
                              />
                            );
                          })}
                        </svg>
                      </div>

                      <div className="flex flex-col justify-between rounded-xl border border-white/10 bg-[#07080a]/90 p-4 lg:col-span-3">
                        <div>
                          <span className="text-xs text-[#9aa5b5]">Session Date</span>
                          <div className="font-mono-num text-base font-bold text-[#f3f5f7]">
                            {MARKET_SERIES.BBCA[historyInspectIdx]?.date}
                          </div>

                          <div className="mt-4 space-y-2.5">
                            {(['BBCA', 'BBRI', 'BMRI'] as StockTicker[]).map((tk) => (
                              <div key={`hist-card-${tk}`} className="rounded-lg border border-white/8 bg-[#0e1116] p-2.5">
                                <div className="flex items-center justify-between text-xs">
                                  <span className="font-bold text-[#f3f5f7]">{tk}.JK</span>
                                  <span className="font-mono-num text-[#34d399]">
                                    Idx {indexedHistory.seriesIdx[tk][historyInspectIdx].toFixed(1)}
                                  </span>
                                </div>
                                <div className="font-mono-num mt-0.5 text-xs text-[#b4becb]">
                                  IDR {MARKET_SERIES[tk][historyInspectIdx]?.adjClose.toFixed(2)}
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        <div className="mt-4 border-t border-white/10 pt-3">
                          <label htmlFor="history-scrubber" className="flex justify-between text-xs text-[#9aa5b5]">
                            <span>Date Scrubber</span>
                            <span className="font-mono-num">{historyInspectIdx + 1} / {indexedHistory.len}</span>
                          </label>
                          <input
                            id="history-scrubber"
                            type="range"
                            min={0}
                            max={indexedHistory.len - 1}
                            value={historyInspectIdx}
                            onChange={(e) => setHistoryInspectIdx(Number(e.target.value))}
                            className="mt-2 h-2 w-full accent-[#10b981]"
                          />
                        </div>
                      </div>
                    </div>
                  </Glass3DCard>
                </motion.div>
              )}

              {activeTab === 'one-session' && (
                <motion.div
                  key="tab-one-session"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="grid grid-cols-1 gap-6 lg:grid-cols-12"
                >
                  <Glass3DCard wrapperClassName="w-full lg:col-span-7" interactiveTilt={false} className="p-5 sm:p-6">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                      <div>
                        <h3 className="text-base font-bold text-[#f3f5f7]">
                          Grouped One-Session MAPE Chart (BBCA, BBRI, BMRI, Mean)
                        </h3>
                        <p className="mt-0.5 text-xs text-[#9aa5b5]">
                          Hover bars or filter stocks to inspect exact error separation (lower is better).
                        </p>
                      </div>

                      <div className="inline-flex rounded-md border border-white/15 bg-[#07080a] p-0.5">
                        {(['mean', 'BBCA', 'BBRI', 'BMRI'] as const).map((k) => (
                          <button
                            key={k}
                            type="button"
                            onClick={() => setHoveredStock(k)}
                            className={`min-h-[36px] rounded px-2.5 text-xs font-semibold transition-colors ${
                              hoveredStock === k
                                ? 'bg-white/14 text-white'
                                : 'text-[#9aa5b5] hover:text-white'
                            }`}
                          >
                            {k === 'mean' ? 'Mean' : k}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 rounded-xl border border-white/10 bg-[#07080a]/90 p-3">
                      <svg
                        viewBox="0 0 640 245"
                        className="h-auto w-full select-none"
                        role="img"
                        aria-label="Grouped column chart of one-session MAPE across BBCA, BBRI, BMRI, and Equal Mean"
                      >
                        <defs>
                          <linearGradient id="barPersist" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#34d399" />
                            <stop offset="100%" stopColor="#059669" />
                          </linearGradient>
                          <linearGradient id="barRed" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#f87171" />
                            <stop offset="100%" stopColor="#b91c1c" />
                          </linearGradient>
                        </defs>

                        {[0, 2, 4, 6].map((pct) => {
                          const y = 205 - (pct / 6.5) * 175;
                          return (
                            <g key={pct}>
                              <line x1="46" x2="622" y1={y} y2={y} stroke="rgba(255,255,255,0.08)" />
                              <text
                                x="38"
                                y={y + 3.5}
                                textAnchor="end"
                                fill="#8b96a6"
                                fontSize="10"
                                fontFamily="IBM Plex Mono"
                              >
                                {pct}%
                              </text>
                            </g>
                          );
                        })}

                        {groups.map((grp, gIdx) => {
                          const gx = 72 + gIdx * 138;
                          const isFocusedGroup = hoveredStock === grp.key;
                          return (
                            <g key={grp.key} opacity={hoveredStock === 'mean' || isFocusedGroup ? 1 : 0.45}>
                              {ORIGINAL_ONE_SESSION_MAPE.map((m, mIdx) => {
                                const val = m[grp.key];
                                const h = (val / 6.5) * 175;
                                const bx = gx + mIdx * 21;
                                const by = 205 - h;
                                const isActiveModel = hoveredModel === null || hoveredModel === m.model;
                                return (
                                  <g
                                    key={`${grp.key}-${m.model}`}
                                    onMouseEnter={() => {
                                      setHoveredModel(m.model);
                                      setHoveredStock(grp.key);
                                    }}
                                    onMouseLeave={() => setHoveredModel(null)}
                                    className="cursor-pointer"
                                    opacity={isActiveModel ? 1 : 0.35}
                                  >
                                    <rect
                                      x={bx}
                                      y={by}
                                      width="16"
                                      height={h}
                                      rx="3"
                                      fill={
                                        m.model === 'Persistence'
                                          ? 'url(#barPersist)'
                                          : m.model === 'Drift60'
                                          ? '#64748b'
                                          : m.model === 'MA20'
                                          ? '#e5b84b'
                                          : 'url(#barRed)'
                                      }
                                    />
                                    {hoveredModel === m.model && isFocusedGroup && (
                                      <g>
                                        <rect
                                          x={bx - 8}
                                          y={by - 19}
                                          width="32"
                                          height="14"
                                          rx="3"
                                          fill="#07080a"
                                          stroke="rgba(255,255,255,0.22)"
                                          strokeWidth="0.7"
                                        />
                                        <text
                                          x={bx + 8}
                                          y={by - 9}
                                          textAnchor="middle"
                                          fill="#f3f5f7"
                                          fontSize="8.5"
                                          fontFamily="IBM Plex Mono"
                                        >
                                          {val.toFixed(2)}
                                        </text>
                                      </g>
                                    )}
                                  </g>
                                );
                              })}
                              <text
                                x={gx + 48}
                                y="226"
                                textAnchor="middle"
                                fill={isFocusedGroup ? '#34d399' : '#c8d0dc'}
                                fontSize="11"
                                fontWeight={isFocusedGroup ? '700' : '500'}
                              >
                                {grp.label}
                              </text>
                            </g>
                          );
                        })}
                      </svg>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 pt-3 text-xs">
                        <div className="flex flex-wrap gap-3">
                          {ORIGINAL_ONE_SESSION_MAPE.map((m) => (
                            <span key={m.model} className="inline-flex items-center gap-1.5 text-[#c8d0dc]">
                              <span
                                className="h-2.5 w-2.5 rounded-sm"
                                style={{ backgroundColor: MODEL_PALETTE[m.model] }}
                              />
                              {m.label}
                            </span>
                          ))}
                        </div>
                        <span className="font-mono-num text-[#34d399]">
                          ~58.6% MAPE reduction (1.61% vs 3.89%)
                        </span>
                      </div>
                    </div>
                  </Glass3DCard>

                  <div className="sv-panel overflow-x-auto rounded-2xl p-5 sm:p-6 lg:col-span-5">
                    <h3 className="text-base font-bold text-[#f3f5f7]">Exact One-Session MAPE Table</h3>
                    <p className="mt-1 text-xs text-[#9aa5b5]">
                      434 targets per stock (1,302 stock-days, 2025 to Oct 2026)
                    </p>
                    <table className="mt-4 w-full border-collapse text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-white/10 text-[#9aa5b5]">
                          <th className="py-2.5 pr-3 font-semibold">Model</th>
                          <th className="px-2 py-2.5 font-semibold">BBCA</th>
                          <th className="px-2 py-2.5 font-semibold">BBRI</th>
                          <th className="px-2 py-2.5 font-semibold">BMRI</th>
                          <th className="pl-2 py-2.5 font-semibold">Mean</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/8 font-mono-num">
                        {ORIGINAL_ONE_SESSION_MAPE.map((row) => (
                          <tr
                            key={row.model}
                            onMouseEnter={() => setHoveredModel(row.model)}
                            onMouseLeave={() => setHoveredModel(null)}
                            className={hoveredModel === row.model ? 'bg-white/[0.06]' : undefined}
                          >
                            <td className="py-3 pr-3 font-sans font-medium text-[#f3f5f7]">
                              {row.label}
                            </td>
                            <td className="px-2 py-3 text-[#d3dbe6]">{row.BBCA.toFixed(2)}%</td>
                            <td className="px-2 py-3 text-[#d3dbe6]">{row.BBRI.toFixed(2)}%</td>
                            <td className="px-2 py-3 text-[#d3dbe6]">{row.BMRI.toFixed(2)}%</td>
                            <td
                              className={`pl-2 py-3 font-bold ${
                                row.model === 'Persistence' ? 'text-[#34d399]' : 'text-[#f3f5f7]'
                              }`}
                            >
                              {row.mean.toFixed(2)}%
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )}

              {activeTab === 'bootstrap' && (
                <motion.div
                  key="tab-bootstrap"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="grid grid-cols-1 gap-6 lg:grid-cols-12"
                >
                  <Glass3DCard wrapperClassName="w-full lg:col-span-6" interactiveTilt={false} className="p-5 sm:p-6">
                    <h3 className="text-base font-bold text-[#f3f5f7]">
                      95% Moving-Block Bootstrap Forest Plot (IDR Loss Gap)
                    </h3>
                    <p className="mt-1 text-xs text-[#9aa5b5]">
                      2,000 replicates, block length 10. Every 95% CI sits strictly above 0 IDR (Holm p = 0.006), confirming persistence beats all 9 candidate pairs.
                    </p>

                    <div className="mt-4 rounded-xl border border-white/10 bg-[#07080a]/90 p-3">
                      <svg
                        viewBox="0 0 540 275"
                        className="h-auto w-full select-none"
                        role="img"
                        aria-label="Forest plot of paired absolute loss differences in IDR with 95 percent moving-block bootstrap confidence intervals"
                      >
                        <rect x="125" y="18" width="390" height="225" fill="rgba(239,68,68,0.04)" />
                        <line x1="125" y1="18" x2="125" y2="243" stroke="#10b981" strokeWidth="1.6" strokeDasharray="4 3" />

                        {[0, 100, 200, 300, 370].map((val) => {
                          const x = 125 + (val / 375) * 390;
                          return (
                            <g key={val}>
                              <line x1={x} x2={x} y1="18" y2="243" stroke="rgba(255,255,255,0.07)" />
                              <text
                                x={x}
                                y="260"
                                textAnchor="middle"
                                fill={val === 0 ? '#34d399' : '#8b96a6'}
                                fontSize="9.5"
                                fontFamily="IBM Plex Mono"
                              >
                                {val === 0 ? '0 IDR' : `+${val}`}
                              </text>
                            </g>
                          );
                        })}

                        {PAIRED_LOSS_DIFFERENCES.map((row, idx) => {
                          const y = 33 + idx * 24;
                          const toX = (v: number) => 125 + (v / 375) * 390;
                          const xLow = toX(row.ciLowIdr);
                          const xHigh = toX(row.ciHighIdr);
                          const xMid = toX(row.lossGapIdr);
                          const isHovered = hoveredCiIdx === idx;
                          return (
                            <g
                              key={`${row.stock}-${row.model}`}
                              onMouseEnter={() => setHoveredCiIdx(idx)}
                              onMouseLeave={() => setHoveredCiIdx(null)}
                              className="cursor-pointer"
                            >
                              {isHovered && (
                                <rect x="6" y={y - 11} width="528" height="22" rx="4" fill="rgba(255,255,255,0.05)" />
                              )}
                              <text
                                x="12"
                                y={y + 3.5}
                                fill={isHovered ? '#ffffff' : '#d3dbe6'}
                                fontSize="10.5"
                                fontFamily="IBM Plex Mono"
                              >
                                {row.stock} · {row.model}
                              </text>
                              <line x1={xLow} x2={xHigh} y1={y} y2={y} stroke="#ef4444" strokeWidth={isHovered ? 2.6 : 1.8} />
                              <line x1={xLow} x2={xLow} y1={y - 4} y2={y + 4} stroke="#f87171" strokeWidth="1.5" />
                              <line x1={xHigh} x2={xHigh} y1={y - 4} y2={y + 4} stroke="#f87171" strokeWidth="1.5" />
                              <polygon
                                points={`${xMid},${y - 4.5} ${xMid + 4.5},${y} ${xMid},${y + 4.5} ${xMid - 4.5},${y}`}
                                fill="#f87171"
                                stroke="#07080a"
                                strokeWidth="1"
                              />
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  </Glass3DCard>

                  <div className="sv-panel overflow-x-auto rounded-2xl p-5 sm:p-6 lg:col-span-6">
                    <h3 className="text-base font-bold text-[#f3f5f7]">
                      Exact Paired Loss Table (Holm 12-Test Family)
                    </h3>
                    <table className="mt-4 w-full min-w-[440px] border-collapse text-left text-xs sm:text-sm">
                      <thead>
                        <tr className="border-b border-white/10 text-[#9aa5b5]">
                          <th className="py-2 pr-3 font-semibold">Stock / Model</th>
                          <th className="px-2 py-2 font-semibold">Loss Gap (IDR)</th>
                          <th className="px-2 py-2 font-semibold">95% CI (IDR)</th>
                          <th className="pl-2 py-2 font-semibold">Holm p</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-white/8 font-mono-num">
                        {PAIRED_LOSS_DIFFERENCES.map((row, idx) => (
                          <tr
                            key={`${row.stock}-${row.model}-tbl`}
                            onMouseEnter={() => setHoveredCiIdx(idx)}
                            onMouseLeave={() => setHoveredCiIdx(null)}
                            className={hoveredCiIdx === idx ? 'bg-white/[0.06]' : undefined}
                          >
                            <td className="py-2.5 pr-3 font-sans font-medium text-[#f3f5f7]">
                              {row.stock} · {row.model}
                            </td>
                            <td className="px-2 py-2.5 font-semibold text-[#f87171]">
                              +{row.lossGapIdr.toFixed(2)}
                            </td>
                            <td className="px-2 py-2.5 text-[#c8d0dc]">
                              {row.ciLowIdr.toFixed(2)} to {row.ciHighIdr.toFixed(2)}
                            </td>
                            <td className="pl-2 py-2.5 text-[#34d399]">{row.holmP.toFixed(3)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )}

              {activeTab === 'horizons' && (
                <motion.div
                  key="tab-horizons"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="space-y-6"
                >
                  {/* Multi-Horizon Empirical Dispersion Fan Diagram */}
                  <Glass3DCard interactiveTilt={false} className="p-5 sm:p-6">
                    <div className="flex flex-col justify-between gap-4 border-b border-white/10 pb-4 sm:flex-row sm:items-center">
                      <div>
                        <h3 className="text-base font-bold text-[#f3f5f7]">
                          How Error Spreads Across 1, 5, and 20 Trading Days Ahead
                        </h3>
                        <p className="mt-0.5 text-xs text-[#9aa5b5]">
                          Comparing Today’s Price baseline against {fanFocus.label} across 415 matched start dates per bank.
                        </p>
                      </div>

                      <div className="flex flex-wrap gap-1.5">
                        {(['MA20', 'LR60', 'MA50', 'Drift60'] as const).map((m) => (
                          <button
                            key={`hist-fan-${m}`}
                            type="button"
                            onClick={() => setFanFocusModel(m)}
                            className={`min-h-[38px] rounded border px-3 text-xs font-semibold transition-colors ${
                              fanFocusModel === m
                                ? 'border-[#ef4444] bg-[#ef4444]/20 text-[#f87171]'
                                : 'border-white/15 bg-[#07080a] text-[#c8d0dc] hover:border-white/30'
                            }`}
                          >
                            Compare {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
                      <div className="rounded-xl border border-white/10 bg-[#07080a]/90 p-3 lg:col-span-8">
                        <svg
                          viewBox="0 0 640 220"
                          className="h-auto w-full select-none"
                          role="img"
                          aria-label={`Horizon error fan diagram comparing Persistence MAPE envelope against ${fanFocus.label} at 1, 5, and 20 sessions`}
                        >
                          <defs>
                            <linearGradient id="histFanRed" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#ef4444" stopOpacity="0.34" />
                              <stop offset="100%" stopColor="#ef4444" stopOpacity="0.14" />
                            </linearGradient>
                            <linearGradient id="histFanGreen" x1="0" y1="0" x2="1" y2="0">
                              <stop offset="0%" stopColor="#10b981" stopOpacity="0.40" />
                              <stop offset="100%" stopColor="#10b981" stopOpacity="0.18" />
                            </linearGradient>
                          </defs>

                          {(() => {
                            const x0 = 64;
                            const x1 = 148;
                            const x5 = 310;
                            const x20 = 602;
                            const midY = 104;
                            const scaleY = 9.2; // 10% maps to 92px above/below midY

                            const pPoly = `${x0},${midY} ${x1},${midY - fanPersist.h1 * scaleY} ${x5},${midY - fanPersist.h5 * scaleY} ${x20},${midY - fanPersist.h20 * scaleY} ${x20},${midY + fanPersist.h20 * scaleY} ${x5},${midY + fanPersist.h5 * scaleY} ${x1},${midY + fanPersist.h1 * scaleY}`;
                            const fPoly = `${x0},${midY} ${x1},${midY - fanFocus.h1 * scaleY} ${x5},${midY - fanFocus.h5 * scaleY} ${x20},${midY - fanFocus.h20 * scaleY} ${x20},${midY + fanFocus.h20 * scaleY} ${x5},${midY + fanFocus.h5 * scaleY} ${x1},${midY + fanFocus.h1 * scaleY}`;

                            return (
                              <>
                                {[-8, -4, 0, 4, 8].map((pct) => {
                                  const y = midY - pct * scaleY;
                                  return (
                                    <g key={`hy-${pct}`}>
                                      <line
                                        x1={x0}
                                        x2={x20}
                                        y1={y}
                                        y2={y}
                                        stroke={pct === 0 ? 'rgba(255,255,255,0.28)' : 'rgba(255,255,255,0.08)'}
                                        strokeDasharray={pct === 0 ? '4 4' : undefined}
                                      />
                                      <text
                                        x={x0 - 8}
                                        y={y + 3.5}
                                        textAnchor="end"
                                        fill="#8b96a6"
                                        fontSize="9.5"
                                        fontFamily="IBM Plex Mono"
                                      >
                                        {pct > 0 ? `+${pct}%` : `${pct}%`}
                                      </text>
                                    </g>
                                  );
                                })}

                                <polygon points={fPoly} fill="url(#histFanRed)" stroke="#f87171" strokeWidth="1.3" />
                                <polygon points={pPoly} fill="url(#histFanGreen)" stroke="#34d399" strokeWidth="1.6" />

                                {[
                                  { x: x1, label: '1 session', p: fanPersist.h1, f: fanFocus.h1 },
                                  { x: x5, label: '5 sessions', p: fanPersist.h5, f: fanFocus.h5 },
                                  { x: x20, label: '20 sessions', p: fanPersist.h20, f: fanFocus.h20 },
                                ].map((pt) => (
                                  <g key={pt.label}>
                                    <line x1={pt.x} x2={pt.x} y1="16" y2="194" stroke="rgba(255,255,255,0.12)" strokeDasharray="2 3" />
                                    <circle cx={pt.x} cy={midY - pt.p * scaleY} r="3.5" fill="#34d399" />
                                    <circle cx={pt.x} cy={midY - pt.f * scaleY} r="3.5" fill="#f87171" />
                                    <text x={pt.x} y="210" textAnchor="middle" fill="#c8d0dc" fontSize="10" fontFamily="IBM Plex Mono">
                                      {pt.label}
                                    </text>
                                  </g>
                                ))}
                              </>
                            );
                          })()}
                        </svg>
                      </div>

                      <div className="space-y-3 lg:col-span-4">
                        <div className="rounded-lg border border-[#10b981]/35 bg-[#10b981]/10 p-3.5">
                          <div className="text-xs text-[#9aa5b5]">Persistence Fan Envelope</div>
                          <div className="font-mono-num mt-1 text-sm font-bold text-[#34d399]">
                            +/-{fanPersist.h1}% -&gt; +/-{fanPersist.h5}% -&gt; +/-{fanPersist.h20}%
                          </div>
                        </div>
                        <div className="rounded-lg border border-[#ef4444]/35 bg-[#ef4444]/10 p-3.5">
                          <div className="text-xs text-[#9aa5b5]">{fanFocus.label} Fan Envelope</div>
                          <div className="font-mono-num mt-1 text-sm font-bold text-[#f87171]">
                            +/-{fanFocus.h1}% -&gt; +/-{fanFocus.h5}% -&gt; +/-{fanFocus.h20}%
                          </div>
                        </div>
                        <p className="text-xs leading-relaxed text-[#b4becb]">
                          Persistence keeps the narrowest empirical error cone at every horizon. Even as MA20’s relative deficit shrinks by 20 sessions, its error envelope remains wider than persistence.
                        </p>
                      </div>
                    </div>
                  </Glass3DCard>

                  <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
                    <div className="sv-panel overflow-x-auto rounded-2xl p-5 sm:p-6 lg:col-span-7">
                      <h3 className="text-base font-bold text-[#f3f5f7]">
                        Relative MAE Skill (%) Across Matched Horizons
                      </h3>
                      <table className="mt-4 w-full min-w-[420px] border-collapse text-left text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b border-white/10 text-[#9aa5b5]">
                            <th className="py-2.5 pr-3 font-semibold">Model</th>
                            <th className="px-3 py-2.5 font-semibold">1 session</th>
                            <th className="px-3 py-2.5 font-semibold">5 sessions</th>
                            <th className="px-3 py-2.5 font-semibold">20 sessions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/8 font-mono-num">
                          {HORIZON_RELATIVE_MAE_SKILL.map((row) => {
                            const cellBg = (v: number) => {
                              if (v === 0) return 'bg-[#10b981]/15 text-[#34d399]';
                              if (v > -20) return 'bg-[#ef4444]/12 text-[#fca5a5]';
                              if (v > -90) return 'bg-[#ef4444]/24 text-[#f87171]';
                              return 'bg-[#ef4444]/38 text-[#fecaca]';
                            };
                            return (
                              <tr key={row.model}>
                                <td className="py-3 pr-3 font-sans font-semibold text-[#f3f5f7]">
                                  {row.label}
                                </td>
                                <td className="px-1.5 py-2">
                                  <span className={`block rounded px-2.5 py-1.5 text-center font-semibold ${cellBg(row.h1)}`}>
                                    {row.h1.toFixed(1)}%
                                  </span>
                                </td>
                                <td className="px-1.5 py-2">
                                  <span className={`block rounded px-2.5 py-1.5 text-center font-semibold ${cellBg(row.h5)}`}>
                                    {row.h5.toFixed(1)}%
                                  </span>
                                </td>
                                <td className="px-1.5 py-2">
                                  <span className={`block rounded px-2.5 py-1.5 text-center font-semibold ${cellBg(row.h20)}`}>
                                    {row.h20.toFixed(1)}%
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>

                      <div className="mt-5 rounded-lg border border-white/10 bg-[#07080a] p-4 text-xs leading-relaxed text-[#b4becb]">
                        <strong className="text-[#f3f5f7]">
                          Multiplicity robustness ({HOLM_CORRECTION_SUMMARY.bootstrapReplicates.toLocaleString()} bootstrap replicates, seed {HOLM_CORRECTION_SUMMARY.bootstrapSeed}):
                        </strong>{' '}
                        Original {HOLM_CORRECTION_SUMMARY.originalFamilySize}-test Holm gives{' '}
                        <span className="font-mono-num text-[#f87171]">
                          {HOLM_CORRECTION_SUMMARY.originalSignificantlyWorse}/{HOLM_CORRECTION_SUMMARY.inScopeComparisons}
                        </span>{' '}
                        significantly worse and{' '}
                        <span className="font-mono-num text-[#f3f5f7]">
                          {HOLM_CORRECTION_SUMMARY.originalSignificantlyBetter}
                        </span>{' '}
                        better; restricted {HOLM_CORRECTION_SUMMARY.restrictedFamilySize}-test gives{' '}
                        <span className="font-mono-num text-[#f87171]">
                          {HOLM_CORRECTION_SUMMARY.restrictedSignificantlyWorse}
                        </span>{' '}
                        and{' '}
                        <span className="font-mono-num text-[#f3f5f7]">
                          {HOLM_CORRECTION_SUMMARY.restrictedSignificantlyBetter}
                        </span>.
                      </div>
                    </div>

                    <div className="sv-panel overflow-x-auto rounded-2xl p-5 sm:p-6 lg:col-span-5">
                      <h3 className="text-base font-bold text-[#f3f5f7]">Matched-Origin MAPE (%)</h3>
                      <table className="mt-4 w-full border-collapse text-left text-xs sm:text-sm">
                        <thead>
                          <tr className="border-b border-white/10 text-[#9aa5b5]">
                            <th className="py-2.5 pr-2 font-semibold">Model</th>
                            <th className="px-2 py-2.5 font-semibold">1-sess</th>
                            <th className="px-2 py-2.5 font-semibold">5-sess</th>
                            <th className="pl-2 py-2.5 font-semibold">20-sess</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-white/8 font-mono-num">
                          {HORIZON_EXTENSION_MAPE.map((row) => (
                            <tr key={row.model}>
                              <td className="py-3 pr-2 font-sans font-medium text-[#f3f5f7]">
                                {row.label}
                              </td>
                              <td className={`px-2 py-3 ${row.model === 'Persistence' ? 'font-bold text-[#34d399]' : 'text-[#d3dbe6]'}`}>
                                {row.h1.toFixed(2)}%
                              </td>
                              <td className={`px-2 py-3 ${row.model === 'Persistence' ? 'font-bold text-[#34d399]' : 'text-[#d3dbe6]'}`}>
                                {row.h5.toFixed(2)}%
                              </td>
                              <td className={`pl-2 py-3 ${row.model === 'Persistence' ? 'font-bold text-[#34d399]' : 'text-[#d3dbe6]'}`}>
                                {row.h20.toFixed(2)}%
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'stress' && (
                <motion.div
                  key="tab-stress"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.22 }}
                  className="grid grid-cols-1 gap-6 lg:grid-cols-12"
                >
                  <Glass3DCard wrapperClassName="w-full lg:col-span-7" interactiveTilt={false} className="p-5 sm:p-6">
                    <h3 className="text-base font-bold text-[#f3f5f7]">
                      2025 vs 2026 Decline Slope Comparison (Equal-Stock MAPE %)
                    </h3>
                    <p className="mt-1 text-xs text-[#9aa5b5]">
                      2026 ends 30 October. Retaining the 2026 decline avoids selection bias and confirms persistence keeps the lowest error in both regimes.
                    </p>

                    <div className="mt-4 rounded-xl border border-white/10 bg-[#07080a]/90 p-3">
                      <svg
                        viewBox="0 0 580 250"
                        className="h-auto w-full select-none"
                        role="img"
                        aria-label="Slope chart comparing 2025 and 2026 MAPE for all five models"
                      >
                        <line x1="205" y1="22" x2="205" y2="212" stroke="rgba(255,255,255,0.22)" />
                        <line x1="415" y1="22" x2="415" y2="212" stroke="rgba(255,255,255,0.22)" />
                        <text x="205" y="234" textAnchor="middle" fill="#c8d0dc" fontSize="11" fontFamily="IBM Plex Mono">
                          2025 Full Year
                        </text>
                        <text x="415" y="234" textAnchor="middle" fill="#e5b84b" fontSize="11" fontFamily="IBM Plex Mono">
                          2026 (to 30 Oct)
                        </text>

                        {ANNUAL_STRATIFICATION_MAPE.map((row) => {
                          const toY = (v: number) => 205 - (v / 6.3) * 175;
                          const y1 = toY(row.y2025);
                          const y2 = toY(row.y2026);
                          const color = MODEL_PALETTE[row.model];
                          const leftOffset: Record<ModelId, number> = {
                            Persistence: 10,
                            Drift60: -8,
                            MA20: 0,
                            LR60: 0,
                            MA50: 0,
                          };
                          const rightOffset: Record<ModelId, number> = {
                            Persistence: 9,
                            Drift60: -9,
                            MA20: 6,
                            LR60: -6,
                            MA50: 0,
                          };
                          const ly1 = y1 + leftOffset[row.model];
                          const ly2 = y2 + rightOffset[row.model];
                          return (
                            <g key={`slope-${row.model}`}>
                              <line x1="205" y1={y1} x2="415" y2={y2} stroke={color} strokeWidth="2.4" />
                              <circle cx="205" cy={y1} r="4.5" fill={color} />
                              <circle cx="415" cy={y2} r="4.5" fill={color} />
                              <line x1="196" y1={ly1} x2="205" y2={y1} stroke={color} strokeWidth="0.9" opacity="0.7" />
                              <line x1="415" y1={y2} x2="424" y2={ly2} stroke={color} strokeWidth="0.9" opacity="0.7" />
                              <text
                                x="192"
                                y={ly1 + 3.5}
                                textAnchor="end"
                                fill="#e2e8f0"
                                fontSize="10"
                                fontFamily="IBM Plex Mono"
                              >
                                {row.label} ({row.y2025.toFixed(2)}%)
                              </text>
                              <text
                                x="428"
                                y={ly2 + 3.5}
                                textAnchor="start"
                                fill={color}
                                fontSize="10"
                                fontFamily="IBM Plex Mono"
                                fontWeight="600"
                              >
                                {row.y2026.toFixed(2)}% ({row.model === 'LR60' ? 'LR60' : row.model === 'Persistence' ? 'Persist' : row.model})
                              </text>
                            </g>
                          );
                        })}
                      </svg>
                    </div>
                  </Glass3DCard>

                  <div className="space-y-6 lg:col-span-5">
                    <div className="sv-panel rounded-2xl p-5 sm:p-6">
                      <h3 className="text-base font-bold text-[#f3f5f7]">
                        Drawdown-Stress Share (&lt;= -10% Trailing 20d Peak)
                      </h3>
                      <p className="mt-1 text-xs text-[#9aa5b5]">
                        Counts out of 415 matched origins per stock.
                      </p>

                      <div className="mt-4 grid grid-cols-3 gap-3">
                        {DRAWDOWN_STRESS_COUNTS.map((s) => {
                          const r = 24;
                          const circ = 2 * Math.PI * r;
                          const offset = circ * (1 - s.sharePct / 100);
                          return (
                            <div key={s.stock} className="flex flex-col items-center rounded-xl border border-[#ef4444]/30 bg-[#07080a] p-3 text-center">
                              <svg width="62" height="62" viewBox="0 0 62 62" aria-hidden="true">
                                <circle cx="31" cy="31" r={r} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth="5" />
                                <circle
                                  cx="31"
                                  cy="31"
                                  r={r}
                                  fill="none"
                                  stroke="#ef4444"
                                  strokeWidth="5"
                                  strokeDasharray={circ}
                                  strokeDashoffset={offset}
                                  strokeLinecap="round"
                                  transform="rotate(-90 31 31)"
                                />
                                <text x="31" y="34.5" textAnchor="middle" fill="#f87171" fontSize="10.5" fontFamily="IBM Plex Mono" fontWeight="700">
                                  {s.sharePct}%
                                </text>
                              </svg>
                              <div className="font-mono-num mt-1 text-xs font-bold text-[#f3f5f7]">{s.stock}</div>
                              <div className="font-mono-num text-[11px] text-[#9aa5b5]">
                                {s.stressOrigins}/{s.totalOrigins}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>

                    <div className="sv-panel rounded-2xl p-5 sm:p-6">
                      <h3 className="text-base font-bold text-[#f3f5f7]">
                        One-Session Skill Under Drawdown Stress (Fig. 8)
                      </h3>
                      <p className="mt-1 text-xs text-[#9aa5b5]">
                        Equal-stock Relative MAE Skill (%) on stress vs other origins (negative = worse than persistence).
                      </p>
                      <div className="mt-3 space-y-2.5 text-xs">
                        {DRAWDOWN_STRESS_SKILL.map((item) => (
                          <div key={`stress-sk-${item.model}`} className="rounded-lg border border-white/8 bg-[#07080a] px-3 py-2">
                            <div className="flex items-center justify-between font-medium text-[#e2e8f0]">
                              <span>{item.label}</span>
                              <span className="font-mono-num">
                                <span className="text-[#f87171]">Stress {item.stressSkillPct.toFixed(1)}%</span>
                                {' · '}
                                <span className="text-[#9aa5b5]">Other {item.otherSkillPct.toFixed(1)}%</span>
                              </span>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    <div className="sv-panel rounded-2xl p-5 sm:p-6">
                      <h3 className="text-base font-bold text-[#f3f5f7]">
                        Balanced Directional Accuracy by Bank (Fig. 4)
                      </h3>
                      <div className="font-mono-num mt-1.5 text-lg font-bold text-[#e5b84b]">
                        Candidates: {DIRECTIONAL_SUMMARY.minBalancedAccPct}% to {DIRECTIONAL_SUMMARY.maxBalancedAccPct}%
                      </div>
                      <div className="mt-3 overflow-x-auto">
                        <table className="w-full text-left font-mono-num text-xs">
                          <thead>
                            <tr className="border-b border-white/10 text-[#9aa5b5]">
                              <th className="py-1.5 pr-2 font-sans">Bank</th>
                              <th className="px-1.5 py-1.5">Drift60</th>
                              <th className="px-1.5 py-1.5">MA20</th>
                              <th className="px-1.5 py-1.5">LR60</th>
                              <th className="pl-1.5 py-1.5">MA50</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-white/8 text-[#d3dbe6]">
                            {DIRECTIONAL_ACCURACY_BY_STOCK.map((r) => (
                              <tr key={`dir-tbl-${r.stock}`}>
                                <td className="py-1.5 pr-2 font-sans font-semibold text-[#f3f5f7]">{r.stock}</td>
                                <td className="px-1.5 py-1.5">{r.Drift60.toFixed(2)}%</td>
                                <td className="px-1.5 py-1.5">{r.MA20.toFixed(2)}%</td>
                                <td className="px-1.5 py-1.5">{r.LR60.toFixed(2)}%</td>
                                <td className="pl-1.5 py-1.5 font-semibold text-[#e5b84b]">{r.MA50.toFixed(2)}%</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                      <p className="mt-2.5 text-xs leading-relaxed text-[#b4becb]">
                        Top score: {DIRECTIONAL_SUMMARY.topPair}. {DIRECTIONAL_SUMMARY.caveat}
                      </p>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </section>
  );
}
