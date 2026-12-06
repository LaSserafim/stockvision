import { useEffect, useRef } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { REFERENCES_LIST } from '../data/paperData';

interface ReferencesModalProps {
  open: boolean;
  onClose: () => void;
}

export function ReferencesModal({ open, onClose }: ReferencesModalProps) {
  const closeBtnRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!open) return;
    closeBtnRef.current?.focus();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
          onClick={onClose}
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="references-modal-title"
            initial={{ opacity: 0, y: 12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            onClick={(e) => e.stopPropagation()}
            className="sv-panel flex max-h-[85vh] w-full max-w-3xl flex-col rounded-2xl p-5 sm:p-6"
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <h2 id="references-modal-title" className="text-lg font-bold text-[#f3f5f7]">
                  Academic References & Data Provenance
                </h2>
                <p className="mt-0.5 text-xs text-[#9aa5b5]">
                  Cited literature and data sources from the STOCKVISION 1.0 manuscript.
                </p>
              </div>
              <button
                ref={closeBtnRef}
                type="button"
                onClick={onClose}
                className="min-h-[44px] min-w-[44px] rounded-md border border-white/15 bg-[#07080a] px-3 text-xs font-semibold text-[#f3f5f7] hover:border-white/35"
              >
                Close (Esc)
              </button>
            </div>

            <div className="mt-4 overflow-y-auto pr-1">
              <ol className="space-y-3 text-xs leading-relaxed text-[#d3dbe6] sm:text-sm">
                {REFERENCES_LIST.map((ref, idx) => (
                  <li key={ref.citation} className="rounded-lg border border-white/8 bg-[#07080a] p-3.5">
                    <span className="font-mono-num mr-2 text-[#10b981]">[{idx + 1}]</span>
                    <span>{ref.citation}</span>
                    {ref.url && (
                      <div className="mt-1.5">
                        <a
                          href={ref.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="font-mono-num text-xs text-[#34d399] underline decoration-[#34d399]/50 underline-offset-2 hover:text-white"
                        >
                          {ref.url}
                        </a>
                      </div>
                    )}
                  </li>
                ))}
              </ol>

              <div className="mt-4 rounded-lg border border-[#e5b84b]/30 bg-[#e5b84b]/10 p-3.5 text-xs leading-relaxed text-[#e2e8f0]">
                <strong>Data source:</strong> User-supplied `BBCA.JK.csv`, `BBRI.JK.csv`, and `BMRI.JK.csv`, described as Yahoo Finance exports (3 January 2022 to 30 October 2026). Retrieval timestamp not supplied; independent exchange/vendor authentication pending.{' '}
                <a
                  href="https://finance.yahoo.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#e5b84b] underline underline-offset-2"
                >
                  https://finance.yahoo.com/
                </a>
              </div>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
