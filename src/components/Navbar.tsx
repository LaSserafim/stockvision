import { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';

interface NavbarProps {
  onOpenReferences: () => void;
  onJumpToCsv: () => void;
}

const NAV_LINKS = [
  { href: '#model-lab', label: 'Model Lab' },
  { href: '#empirical-record', label: 'Historical Record' },
  { href: '#diagnostics', label: 'Precision vs Direction' },
  { href: '#framework', label: '5-Step Framework' },
  { href: '#integrity', label: 'Integrity' },
];

export function Navbar({ onOpenReferences, onJumpToCsv }: NavbarProps) {
  const [mobileOpen, setMobileOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && mobileOpen) {
        setMobileOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileOpen]);

  return (
    <header className="sv-glass-nav sticky top-0 z-40 w-full">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6 lg:px-8">
        <a
          href="#top"
          className="flex min-h-[44px] items-center gap-3 text-left text-[#f3f5f7] transition-opacity hover:opacity-90"
        >
          <svg
            width="28"
            height="28"
            viewBox="0 0 28 28"
            fill="none"
            aria-hidden="true"
            className="shrink-0"
          >
            <rect x="2" y="2" width="24" height="24" rx="4" stroke="rgba(255,255,255,0.22)" strokeWidth="1.5" />
            <line x1="7" y1="19" x2="13" y2="12" stroke="#10b981" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="13" y1="12" x2="21" y2="17" stroke="#ef4444" strokeWidth="2.2" strokeLinecap="round" />
            <line x1="7" y1="15" x2="21" y2="15" stroke="rgba(255,255,255,0.4)" strokeWidth="1.2" strokeDasharray="2 2" />
          </svg>
          <div>
            <span className="block text-sm font-bold tracking-tight text-[#f3f5f7]">STOCKVISION 1.0</span>
            <span className="block text-[11px] text-[#9aa5b5]">BINUS School Semarang</span>
          </div>
        </a>

        <nav aria-label="Primary sections" className="hidden items-center gap-1 lg:flex">
          {NAV_LINKS.map((item) => (
            <a
              key={item.href}
              href={item.href}
              className="inline-flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-[#c8d0dc] transition-colors hover:bg-white/6 hover:text-white"
            >
              {item.label}
            </a>
          ))}
        </nav>

        <div className="hidden items-center gap-2 lg:flex">
          <button
            type="button"
            onClick={onOpenReferences}
            className="min-h-[44px] rounded-md border border-white/15 bg-[#0e1116] px-3.5 text-sm font-medium text-[#f3f5f7] transition-colors hover:border-white/30 hover:bg-[#161b24]"
          >
            Citations (11)
          </button>
          <button
            type="button"
            onClick={onJumpToCsv}
            className="min-h-[44px] rounded-md bg-[#10b981] px-4 text-sm font-semibold text-[#04130d] transition-colors hover:bg-[#34d399]"
          >
            Upload Yahoo CSV
          </button>
        </div>

        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-controls="mobile-nav-drawer"
          className="inline-flex min-h-[44px] min-w-[44px] items-center gap-2 rounded-md border border-white/15 bg-[#0e1116] px-3 text-sm font-medium text-[#f3f5f7] lg:hidden"
        >
          <span>{mobileOpen ? 'Close' : 'Menu'}</span>
        </button>
      </div>

      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            id="mobile-nav-drawer"
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: 'auto' }}
            exit={{ opacity: 0, height: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden border-t border-white/10 bg-[#0b0d12] lg:hidden"
          >
            <nav aria-label="Mobile sections" className="mx-auto flex max-w-7xl flex-col gap-1 px-4 py-3 sm:px-6">
              {NAV_LINKS.map((item) => (
                <a
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="flex min-h-[44px] items-center rounded-md px-3 text-sm font-medium text-[#d5dce6] hover:bg-white/6 hover:text-white"
                >
                  {item.label}
                </a>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-white/10 pt-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenReferences();
                  }}
                  className="min-h-[44px] flex-1 rounded-md border border-white/15 bg-[#0e1116] px-4 text-sm font-medium text-[#f3f5f7]"
                >
                  Citations (11)
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onJumpToCsv();
                  }}
                  className="min-h-[44px] flex-1 rounded-md bg-[#10b981] px-4 text-sm font-semibold text-[#04130d]"
                >
                  Upload Yahoo CSV
                </button>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
