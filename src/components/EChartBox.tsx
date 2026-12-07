import { useEffect, useRef } from 'react';
import type { EChartsOption } from 'echarts';
import { echarts } from '../lib/echartsSetup';

interface EChartBoxProps {
  option: EChartsOption;
  height: number | string;
  className?: string;
  ariaLabel: string;
  onHighlightIndex?: (dataIndex: number) => void;
}

export function EChartBox({
  option,
  height,
  className = '',
  ariaLabel,
  onHighlightIndex,
}: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<ReturnType<typeof echarts.init> | null>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const instance = echarts.init(el, undefined, {
      renderer: 'canvas',
      devicePixelRatio: Math.min(window.devicePixelRatio || 1, 2),
    });
    chartRef.current = instance;

    const ro = new ResizeObserver(() => {
      instance.resize();
    });
    ro.observe(el);

    return () => {
      ro.disconnect();
      instance.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    const instance = chartRef.current;
    if (!instance) return;
    instance.setOption(option, { notMerge: true, lazyUpdate: true });
  }, [option]);

  useEffect(() => {
    const instance = chartRef.current;
    if (!instance || !onHighlightIndex) return;

    const handleUpdateAxisPointer = (event: unknown) => {
      const evt = event as { axesInfo?: Array<{ value?: number }> };
      const idx = evt?.axesInfo?.[0]?.value;
      if (typeof idx === 'number' && !Number.isNaN(idx)) {
        onHighlightIndex(idx);
      }
    };

    const handleClick = (params: { dataIndex?: number }) => {
      if (typeof params.dataIndex === 'number') {
        onHighlightIndex(params.dataIndex);
      }
    };

    instance.on('updateAxisPointer', handleUpdateAxisPointer);
    instance.on('click', handleClick);

    return () => {
      instance.off('updateAxisPointer', handleUpdateAxisPointer);
      instance.off('click', handleClick);
    };
  }, [onHighlightIndex]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      style={{ height: typeof height === 'number' ? `${height}px` : height }}
      className={`w-full ${className}`}
    />
  );
}
