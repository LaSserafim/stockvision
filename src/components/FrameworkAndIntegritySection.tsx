import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  EDUCATIONAL_FRAMEWORK_STEPS,
  INDONESIA_LITERACY_2026,
  PAPER_META,
} from '../data/paperData';
import { Glass3DCard } from './Glass3DCard';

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
        className="relative z-10 border-b border-white/10 py-16 sm:py-24"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-5">
              <h2 className="text-2xl font-bold tracking-tight text-[#f3f5f7] sm:text-4xl">
                A 5-step checklist before trusting any stock forecast
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#c6d0dd] sm:text-base">
                Indonesia’s 2026 financial survey ({INDONESIA_LITERACY_2026.source}) found that{' '}
                <span className="font-mono-num font-semibold text-[#f3f5f7]">
                  {INDONESIA_LITERACY_2026.inclusionPct}%
                </span>{' '}
                of people have access to financial services, while financial literacy stands at{' '}
                <span className="font-mono-num font-semibold text-[#f3f5f7]">
                  {INDONESIA_LITERACY_2026.literacyPct}%
                </span>. That gap motivates teaching everyday investors how to check a forecast against a simple baseline before risking money.
              </p>

              <Glass3DCard interactiveTilt={false} className="mt-6 space-y-4 p-5">
                <div>
                  <div className="flex justify-between text-xs font-medium text-[#d3dbe6]">
                    <span>Financial Inclusion (2026 SNLIK)</span>
                    <span className="font-mono-num font-bold text-[#34d399]">
                      {INDONESIA_LITERACY_2026.inclusionPct}%
                    </span>
                  </div>
                  <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-black/50">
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
                  <div className="mt-1.5 h-3 w-full overflow-hidden rounded-full bg-black/50">
                    <div
                      className="h-full rounded-full bg-[#e5b84b]"
                      style={{ width: `${INDONESIA_LITERACY_2026.literacyPct}%` }}
                    />
                  </div>
                </div>

                <p className="border-t border-white/10 pt-3 text-xs text-[#9aa5b5]">
                  Note: This 5-step checklist is an educational proposal; classroom outcomes have not yet been measured in a live trial.
                </p>
              </Glass3DCard>
            </div>

            <Glass3DCard
              wrapperClassName="w-full lg:col-span-7"
              interactiveTilt={false}
              className="p-5 sm:p-6"
            >
              <h3 className="text-base font-bold text-[#f3f5f7]">
                Interactive 5-Step Checklist (Walkthrough on BBCA)
              </h3>
              <p className="mt-1 text-xs text-[#9aa5b5]">
                Click any step to see the question to ask and what happened on our real BBCA example.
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
                      className={`min-h-[48px] w-full rounded-xl border p-3.5 text-left transition-colors ${
                        isActive
                          ? 'border-[#10b981]/60 bg-[#10b981]/12'
                          : 'border-white/10 bg-black/35 hover:border-white/25'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-3">
                        <span className="text-sm font-semibold text-[#f3f5f7]">
                          <span className="font-mono-num mr-2 text-[#34d399]">0{item.step}.</span>
                          {item.title}
                        </span>
                        <span className="font-mono-num text-xs text-[#9aa5b5]">
                          {isActive ? 'Open' : 'View'}
                        </span>
                      </div>
                      {isActive && (
                        <motion.div
                          initial={{ opacity: 0, y: 4 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="mt-3 space-y-2 border-t border-white/10 pt-3 text-xs leading-relaxed"
                        >
                          <p className="text-[#d3dbe6]">
                            <strong className="text-[#f3f5f7]">Question to ask:</strong> {currentStep.question}
                          </p>
                          <p className="rounded-lg bg-black/50 p-2.5 font-mono-num text-[#34d399]">
                            BBCA Check: {currentStep.workedCheck}
                          </p>
                        </motion.div>
                      )}
                    </button>
                  );
                })}
              </div>
            </Glass3DCard>
          </div>
        </div>
      </section>

      <section id="integrity" className="relative z-10 border-b border-white/10 py-16 sm:py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <h2 className="text-2xl font-bold tracking-tight text-[#f3f5f7] sm:text-3xl">
                Data Verification &amp; Study Limits
              </h2>
              <p className="mt-1 text-sm text-[#9aa5b5]">
                Transparent notes on how calculations were checked and what this study does not claim.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenReferences}
              className="min-h-[44px] self-start rounded-lg border border-white/20 bg-white/[0.06] px-4 text-sm font-semibold text-[#f3f5f7] backdrop-blur-md hover:border-white/35"
            >
              View All 11 Academic References
            </button>
          </div>

          <div className="mt-8 grid grid-cols-1 gap-6 lg:grid-cols-2">
            <div className="sv-panel rounded-2xl p-5 sm:p-6">
              <h3 className="text-base font-bold text-[#f3f5f7]">Independent Verification Check</h3>
              <p className="mt-2 text-sm leading-relaxed text-[#c6d0dd]">
                A separate verification script rebuilt all{' '}
                <span className="font-mono-num font-semibold text-[#f3f5f7]">
                  {PAPER_META.verificationReconstructedOriginal.toLocaleString()}
                </span>{' '}
                next-day forecasts and{' '}
                <span className="font-mono-num font-semibold text-[#f3f5f7]">
                  {PAPER_META.verificationReconstructedMatched.toLocaleString()}
                </span>{' '}
                multi-day forecasts directly from the price CSVs, matching archived outputs within{' '}
                <span className="font-mono-num font-semibold text-[#34d399]">
                  IDR {PAPER_META.verificationToleranceIdr}
                </span>.
              </p>
            </div>

            <div className="sv-panel rounded-2xl p-5 sm:p-6">
              <h3 className="text-base font-bold text-[#f3f5f7]">What This Study Does Not Claim</h3>
              <ul className="mt-2 list-disc space-y-2 pl-5 text-sm leading-relaxed text-[#c6d0dd]">
                <li>
                  Covers three major Indonesian banks (BBCA, BBRI, BMRI) from Jan 2022 to Oct 2026; results may differ on other stocks or timeframes.
                </li>
                <li>
                  Uses Yahoo Finance adjusted closing prices; dividend and split adjustments are applied retrospectively.
                </li>
                <li>
                  Multi-day horizon comparisons, 10% drawdown stress counts, and close-error direction checks were exploratory follow-ups.
                </li>
                <li>
                  Does not simulate brokerage fees, taxes, or live trading execution.
                </li>
              </ul>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
