import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  EDUCATIONAL_FRAMEWORK_STEPS,
  INDONESIA_LITERACY_2026,
  PAPER_META,
} from '../data/paperData';

interface FrameworkAndIntegritySectionProps {
  onOpenReferences: () => void;
}

export function FrameworkAndIntegritySection({
  onOpenReferences,
}: FrameworkAndIntegritySectionProps) {
  const [activeStep, setActiveStep] = useState<number>(1);
  const currentStep =
    EDUCATIONAL_FRAMEWORK_STEPS.find((s) => s.step === activeStep) ??
    EDUCATIONAL_FRAMEWORK_STEPS[0];

  return (
    <>
      <section
        id="framework"
        className="border-b border-white/10 bg-[#090b0f] py-16 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <p className="font-mono-num text-xs font-semibold text-[#10b981]">
                SECTION 04 · BENCHMARK-FIRST EDUCATIONAL FRAMEWORK
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#f3f5f7] sm:text-4xl">
                Closing the interpretation gap for Indonesian retail investors
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#b4becb] sm:text-base">
                The 2026 National Survey of Financial Literacy and Inclusion ({INDONESIA_LITERACY_2026.source}) reports a{' '}
                <span className="font-mono-num font-semibold text-[#f3f5f7]">
                  {INDONESIA_LITERACY_2026.inclusionPct}%
                </span>{' '}
                inclusion index alongside a{' '}
                <span className="font-mono-num font-semibold text-[#f3f5f7]">
                  {INDONESIA_LITERACY_2026.literacyPct}%
                </span>{' '}
                literacy index. While broad indices do not directly measure chart reading, that gap motivates teaching learners to test forecast claims against persistence before acting.
              </p>

              <div className="sv-panel mt-6 rounded-xl p-5 space-y-4">
                <div>
                  <div className="flex justify-between text-xs font-medium text-[#d3dbe6]">
                    <span>Financial Inclusion (2026 SNLIK)</span>
                    <span className="font-mono-num font-bold text-[#34d399]">
                      {INDONESIA_LITERACY_2026.inclusionPct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-[#07080a]">
                    <div
                      className="h-full rounded-full bg-[#10b981]"
                      style={{ width: `${INDONESIA_LITERACY_2026.inclusionPct}%` }}
                    />
                  </div>
                </div>

                <div>
                  <div className="flex justify-between text-xs font-medium text-[#d3dbe6]">
                    <span>Financial Literacy (2026 SNLIK)</span>
                    <span className="font-mono-num font-bold text-[#e5b84b]">
                      {INDONESIA_LITERACY_2026.literacyPct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-[#07080a]">
                    <div
                      className="h-full rounded-full bg-[#e5b84b]"
                      style={{ width: `${INDONESIA_LITERACY_2026.literacyPct}%` }}
                    />
                  </div>
                </div>

                <p className="border-t border-white/10 pt-3 text-xs text-[#9aa5b5]">
                  Note: The 5-step framework is an educational proposal whose classroom effectiveness has not yet been tested in an empirical trial.
                </p>
              </div>
            </div>

            <div className="sv-panel rounded-2xl p-5 sm:p-6 lg:col-span-7">
              <h3 className="text-base font-bold text-[#f3f5f7]">
                Interactive 5-Step Evaluation Protocol (Applied to BBCA Worked Example)
              </h3>
              <p className="mt-1 text-xs text-[#9aa5b5]">
                Select each step to trace how a student or investor audits a forecast claim before trading.
              </p>

              <div className="mt-5 flex flex-col gap-2">
                {EDUCATIONAL_FRAMEWORK_STEPS.map((item) => {
                  const isActive = item.step === activeStep;
                  return (
                    <button
                      key={item.step}
                      type="button"
                      onClick={() => setActiveStep(item.step)}
                      aria-expanded={isActive}
                      className={`min-h-[48px] w-full rounded-lg border p-3.5 text-left transition-colors ${
                        isActive
                          ? 'border-[#10b981]/60 bg-[#10b981]/10'
                          : 'border-white/10 bg-[#07080a] hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold text-[#f3f5f7]">
                          <span className="font-mono-num mr-2 text-[#10b981]">0{item.step}.</span>
                          {item.title}
                        </span>
                        <span className="font-mono-num text-xs text-[#9aa5b5]">
                          {isActive ? 'Inspecting' : 'Select'}
                        </span>
                      </div>
                      {isActive && (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="mt-3 space-y-2 border-t border-white/10 pt-3 text-xs leading-relaxed"
                        >
                          <p className="text-[#c8d0dc]">
                            <strong className="text-[#f3f5f7]">Audit Question:</strong> {currentStep.question}
                          </p>
                          <p className="rounded bg-[#07080a] p-2.5 font-mono-num text-[#34d399]">
                            BBCA Check: {currentStep.workedCheck}
                          </p>
                        </motion.div>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="integrity" className="border-b border-white/10 bg-[#07080a] py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="font-mono-num text-xs font-semibold text-[#9aa5b5]">
                SECTION 05 · RESEARCH INTEGRITY & SCOPE BOUNDARIES
              </p>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-[#f3f5f7] sm:text-3xl">
                Verification, limitations, and pre-submission disclosures
              </h2>
            </div>
            <button
              type="button"
              onClick={onOpenReferences}
              className="min-h-[44px] self-start rounded-md border border-white/20 bg-[#0e1116] px-4 text-sm font-semibold text-[#f3f5f7] hover:border-white/35"
            >
              View All 11 References & Data Source
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="sv-panel rounded-xl p-5 sm:p-6">
              <h3 className="text-base font-bold text-[#f3f5f7]">Computational Cross-Check</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#b4becb]">
                The independent verification script reconstructs{' '}
                <span className="font-mono-num font-semibold text-[#f3f5f7]">
                  {PAPER_META.verificationReconstructedOriginal.toLocaleString()}
                </span>{' '}
                original forecasts and{' '}
                <span className="font-mono-num font-semibold text-[#f3f5f7]">
                  {PAPER_META.verificationReconstructedMatched.toLocaleString()}
                </span>{' '}
                matched-horizon forecasts directly from the supplied CSVs, matching archived outputs within{' '}
                <span className="font-mono-num font-semibold text-[#34d399]">
                  IDR {PAPER_META.verificationToleranceIdr}
                </span>.
              </p>
              <p className="mt-3 text-xs leading-relaxed text-[#9aa5b5]">
                This verifies arithmetic reproducibility on the supplied files. It does not substitute for external exchange/vendor authentication of corporate actions.
              </p>
            </div>

            <div className="sv-panel rounded-xl p-5 sm:p-6">
              <h3 className="text-base font-bold text-[#f3f5f7]">Explicit Study Limitations</h3>
              <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#b4becb]">
                <li>
                  Purposive sample of three Indonesian banking stocks (BBCA, BBRI, BMRI) over one span (Jan 2022 to Oct 2026); not representative of all IDX equities.
                </li>
                <li>
                  Retrospective adjusted closes may reflect adjustments unavailable on historical forecast dates; raw-close sensitivity preserves ranking but not full provenance.
                </li>
                <li>
                  Original analysis was not preregistered; 5/20-session horizons, &lt;= -10% stress thresholds, and precision-direction counts are exploratory.
                </li>
                <li>
                  No transaction costs, slippage, order-book liquidity, or live classroom intervention outcomes were evaluated.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
