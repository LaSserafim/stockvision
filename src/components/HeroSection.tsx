import { useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { motion } from 'framer-motion';
import type { EChartsOption } from 'echarts';
import historicalMarketData from '../data/historicalMarketData.json';
import { PAPER_META, WORKED_EXAMPLE_BBCA } from '../data/paperData';
import type { PriceRow } from '../engine/forecastEngine';
import { EChartBox } from './EChartBox';
import { Glass3DCard } from './Glass3DCard';

const MARKET_SERIES = historicalMarketData as Record<'BBCA' | 'BBRI' | 'BMRI', PriceRow[]>;

interface HeroSectionProps {
  onOpenLab: () => void;
  onOpenRecord: () => void;
}

export function HeroSection({ onOpenLab, onOpenRecord }: HeroSectionProps) {
  const heroRef = useRef<HTMLElement | null>(null);
  const [viewMode, setViewMode] = useState<'comparison' | 'anatomy'>('comparison');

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
    }, heroRef);

    return () => ctx.revert();
  }, []);

  const ex = WORKED_EXAMPLE_BBCA;

  // Build 32 real BBCA.JK trading days (Dec 2024 to Jan 2025) centered on 2-3 Jan 2025.
  const chartData = useMemo(() => {
    const bbca = MARKET_SERIES.BBCA;
    const targetJan3Idx = bbca.findIndex((r) => r.date === '2025-01-03');
    const startIdx = Math.max(20, targetJan3Idx - 18);
    const endIdx = Math.min(bbca.length - 1, targetJan3Idx + 13);

    const dates: string[] = [];
    const candles: Array<[number, number, number, number]> = [];
    const closes: number[] = [];
    const ma20Series: number[] = [];
    const ma20Errors: Array<{ value: number; itemStyle: { color: string }; wrongDir: boolean; gapIdr: number }> = [];
    const persistErrors: number[] = [];

    for (let i = startIdx; i <= endIdx; i += 1) {
      const row = bbca[i];
      const prev = bbca[i - 1];
      const ratio = row.close > 0 ? row.adjClose / row.close : 1;

      const openAdj = Number((row.open * ratio).toFixed(2));
      const closeAdj = Number(row.adjClose.toFixed(2));
      const lowAdj = Number((row.low * ratio).toFixed(2));
      const highAdj = Number((row.high * ratio).toFixed(2));

      // MA20 forecast made at prior close (i - 1) predicting day i
      const ma20Pred = Number(
        (bbca.slice(i - 20, i).reduce((sum, r) => sum + r.adjClose, 0) / 20).toFixed(2)
      );
      const apeMa20 = Number(((Math.abs(closeAdj - ma20Pred) / closeAdj) * 100).toFixed(2));
      const apePersist = Number(((Math.abs(closeAdj - prev.adjClose) / closeAdj) * 100).toFixed(2));
      const gapIdr = Number(Math.abs(closeAdj - ma20Pred).toFixed(2));

      const actMove = closeAdj - prev.adjClose;
      const predMove = ma20Pred - prev.adjClose;
      const wrongDir = actMove !== 0 && (predMove === 0 || Math.sign(actMove) !== Math.sign(predMove));

      dates.push(row.date);
      candles.push([openAdj, closeAdj, lowAdj, highAdj]);
      closes.push(closeAdj);
      ma20Series.push(ma20Pred);
      ma20Errors.push({
        value: apeMa20,
        wrongDir,
        gapIdr,
        itemStyle: {
          color:
            row.date === '2025-01-03'
              ? '#e5b84b'
              : wrongDir
              ? 'rgba(239, 68, 68, 0.85)'
              : 'rgba(16, 185, 129, 0.78)',
        },
      });
      persistErrors.push(apePersist);
    }

    return { dates, candles, closes, ma20Series, ma20Errors, persistErrors };
  }, []);

  const heroChartOption: EChartsOption = useMemo(() => {
    const jan3Index = chartData.dates.indexOf('2025-01-03');
    return {
      animationDuration: 650,
      backgroundColor: 'transparent',
      tooltip: {
        trigger: 'axis',
        confine: true,
        axisPointer: {
          type: 'cross',
          link: [{ xAxisIndex: 'all' }],
          lineStyle: { color: 'rgba(255,255,255,0.28)', type: 'dashed' },
          crossStyle: { color: 'rgba(255,255,255,0.28)' },
        },
        backgroundColor: 'rgba(9, 13, 20, 0.94)',
        borderColor: 'rgba(255, 255, 255, 0.18)',
        borderWidth: 1,
        textStyle: { color: '#f3f5f7', fontFamily: 'IBM Plex Mono, monospace', fontSize: 11 },
        formatter: (params: unknown) => {
          const list = Array.isArray(params) ? params : [];
          if (list.length === 0) return '';
          const idx = (list[0] as { dataIndex?: number }).dataIndex ?? 0;
          const date = chartData.dates[idx];
          const actual = chartData.closes[idx];
          const ma20 = chartData.ma20Series[idx];
          const errInfo = chartData.ma20Errors[idx];
          const pErr = chartData.persistErrors[idx];
          const dirBadge = errInfo.wrongDir
            ? '<span style="color:#f87171;font-weight:700">Wrong direction</span>'
            : '<span style="color:#34d399;font-weight:700">Right direction</span>';
          return [
            `<div style="font-weight:700;margin-bottom:4px;color:#e5b84b">${date} · BBCA.JK</div>`,
            `<div>Actual Close: <b>IDR ${actual.toLocaleString('en-US', { minimumFractionDigits: 2 })}</b></div>`,
            `<div>20-Day Avg Forecast: <b>IDR ${ma20.toLocaleString('en-US', { minimumFractionDigits: 2 })}</b></div>`,
            `<div>MA20 Error Margin: <b>IDR ${errInfo.gapIdr}</b> (${errInfo.value}%)</div>`,
            `<div>Today's Price Error: <b>${pErr}%</b></div>`,
            `<div style="margin-top:4px">${dirBadge}</div>`,
          ].join('');
        },
      },
      axisPointer: {
        link: [{ xAxisIndex: 'all' }],
      },
      grid: [
        { left: 54, right: 16, top: 26, height: '52%' },
        { left: 54, right: 16, top: '69%', height: '21%' },
      ],
      xAxis: [
        {
          type: 'category',
          data: chartData.dates,
          boundaryGap: true,
          axisLine: { lineStyle: { color: 'rgba(255,255,255,0.14)' } },
          axisLabel: { show: false },
          axisTick: { show: false },
        },
        {
          type: 'category',
          gridIndex: 1,
          data: chartData.dates,
          boundaryGap: true,
          axisLine: { lineStyle: { color: 'rgba(255,255,255,0.14)' } },
          axisLabel: {
            color: '#8b96a6',
            fontSize: 9.5,
            fontFamily: 'IBM Plex Mono',
            interval: 6,
            formatter: (v: string) => v.slice(5),
          },
          axisTick: { show: false },
        },
      ],
      yAxis: [
        {
          scale: true,
          splitNumber: 3,
          axisLine: { show: false },
          splitLine: { lineStyle: { color: 'rgba(255,255,255,0.07)' } },
          axisLabel: {
            color: '#8b96a6',
            fontSize: 9.5,
            fontFamily: 'IBM Plex Mono',
            formatter: (v: number) => v.toLocaleString(),
          },
        },
        {
          gridIndex: 1,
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
          name: 'BBCA Price (OHLC)',
          type: 'candlestick',
          data: chartData.candles,
          itemStyle: {
            color: '#10b981',
            color0: '#ef4444',
            borderColor: '#34d399',
            borderColor0: '#f87171',
          },
          markLine:
            jan3Index >= 0
              ? {
                  symbol: ['none', 'none'],
                  silent: true,
                  lineStyle: { color: '#e5b84b', type: 'dashed', width: 1.2 },
                  label: {
                    show: true,
                    formatter: '3 Jan',
                    color: '#e5b84b',
                    fontSize: 9.5,
                    fontFamily: 'IBM Plex Mono',
                    position: 'end',
                  },
                  data: [{ xAxis: jan3Index }],
                }
              : undefined,
        },
        {
          name: '20-Day Average (MA20)',
          type: 'line',
          data: chartData.ma20Series,
          smooth: 0.25,
          showSymbol: false,
          lineStyle: { color: '#e5b84b', width: 2 },
        },
        {
          name: 'MA20 Error (%)',
          type: 'bar',
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: chartData.ma20Errors,
          barWidth: '58%',
          markLine: {
            symbol: ['none', 'none'],
            silent: true,
            lineStyle: { color: 'rgba(255,255,255,0.28)', type: 'dashed', width: 1 },
            label: {
              show: true,
              formatter: '2%',
              color: '#9aa5b5',
              fontSize: 8.5,
              position: 'insideEndTop',
            },
            data: [{ yAxis: 2 }],
          },
        },
        {
          name: "Today's Price Error (%)",
          type: 'line',
          xAxisIndex: 1,
          yAxisIndex: 1,
          data: chartData.persistErrors,
          smooth: 0.2,
          showSymbol: false,
          lineStyle: { color: '#34d399', width: 1.5, type: 'dotted' },
        },
      ],
    };
  }, [chartData]);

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
            <span className="font-mono-num font-semibold text-[#34d399]">1.61%</span> average error, beating every chart model. Even when 20-day moving average forecasts landed within 2% of the true price, they pointed the wrong way{' '}
            <span className="font-mono-num font-semibold text-[#f87171]">24.7%</span> of the time (95 of 385 cases).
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
          aria-label="Real BBCA 2-chart synchronized view: Dec 2024 to Jan 2025"
          className="sv-hero-reveal lg:col-span-6"
        >
          <Glass3DCard accent="neutral" interactiveTilt={false} className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h2 className="text-base font-bold text-[#f3f5f7]">
                  Real BBCA Price &amp; Daily Forecast Error (Dec 2024 to Jan 2025)
                </h2>
                <p className="mt-0.5 text-xs text-[#9aa5b5]">
                  Top: OHLC candlesticks vs 20-day average · Bottom: daily error % (red = wrong direction)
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
                  2-Chart View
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
                  3 Jan Breakdown
                </button>
              </div>
            </div>

            {viewMode === 'comparison' ? (
              <div className="mt-4 space-y-4">
                <div className="rounded-xl border border-white/10 bg-[#05070a]/75 p-2 sm:p-3">
                  <EChartBox
                    option={heroChartOption}
                    height={310}
                    ariaLabel="Synchronized two-panel BBCA candlestick and daily prediction error chart from December 2024 to January 2025"
                  />
                  <div className="mt-1 flex flex-wrap items-center justify-between gap-2 border-t border-white/10 px-2 pt-2 text-[11px] text-[#9aa5b5]">
                    <span>Hover any candle or bar to inspect exact price, forecast, and error %</span>
                    <span className="font-mono-num text-[#e5b84b]">Gold line = 20-Day Avg</span>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-[#10b981]/30 bg-[#10b981]/10 p-3">
                    <div className="text-xs text-[#b4becb]">3 Jan Price Gap</div>
                    <div className="font-mono-num mt-0.5 text-xl font-bold text-[#34d399]">
                      {ex.apePct}% off
                    </div>
                    <div className="mt-0.5 text-xs text-[#d3dbe6]">IDR 9,108.28 vs 8,978.39</div>
                  </div>

                  <div className="rounded-xl border border-[#ef4444]/35 bg-[#ef4444]/10 p-3">
                    <div className="text-xs text-[#b4becb]">3 Jan Direction</div>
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
                  On 3 Jan 2025, the 20-day moving average produced 2.85x more price error than simply holding 2 Jan’s price, while predicting an upward bounce right before a drop.
                </p>
              </motion.div>
            )}
          </Glass3DCard>
        </aside>
      </div>
    </section>
  );
}
