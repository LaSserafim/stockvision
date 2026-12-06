import { useRef, type ReactNode } from 'react';
import { motion, useMotionTemplate, useMotionValue, useSpring } from 'framer-motion';

interface Glass3DCardProps {
  children: ReactNode;
  className?: string;
  wrapperClassName?: string;
  accent?: 'neutral' | 'emerald' | 'crimson';
  interactiveTilt?: boolean;
}

export function Glass3DCard({
  children,
  className = '',
  wrapperClassName = 'w-full',
  accent = 'neutral',
  interactiveTilt = true,
}: Glass3DCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const rawRx = useMotionValue(0);
  const rawRy = useMotionValue(0);
  const rawGx = useMotionValue(50);
  const rawGy = useMotionValue(20);

  const rotateX = useSpring(rawRx, { stiffness: 180, damping: 24 });
  const rotateY = useSpring(rawRy, { stiffness: 180, damping: 24 });
  const glowBg = useMotionTemplate`radial-gradient(480px circle at ${rawGx}% ${rawGy}%, rgba(255,255,255,0.07), transparent 65%)`;

  const accentBorder =
    accent === 'emerald'
      ? 'border-[#10b981]/30'
      : accent === 'crimson'
      ? 'border-[#ef4444]/30'
      : 'border-white/15';

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!interactiveTilt || !cardRef.current) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

    const rect = cardRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;

    rawRx.set((0.5 - py) * 4.2);
    rawRy.set((px - 0.5) * 4.2);
    rawGx.set(px * 100);
    rawGy.set(py * 100);
  };

  const handleMouseLeave = () => {
    rawRx.set(0);
    rawRy.set(0);
    rawGx.set(50);
    rawGy.set(20);
  };

  return (
    <div style={{ perspective: '1200px' }} className={wrapperClassName}>
      <motion.div
        ref={cardRef}
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        style={interactiveTilt ? { rotateX, rotateY, transformStyle: 'preserve-3d' } : undefined}
        className={`sv-glass-3d relative overflow-hidden rounded-2xl border ${accentBorder} ${className}`}
      >
        <motion.div
          aria-hidden="true"
          style={{ background: glowBg }}
          className="pointer-events-none absolute inset-0 z-0"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-0 h-px bg-gradient-to-r from-transparent via-white/35 to-transparent"
        />
        <div className="relative z-10">{children}</div>
      </motion.div>
    </div>
  );
}
