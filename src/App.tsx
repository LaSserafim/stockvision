import { useState } from 'react';
import { WebGPUBackdrop } from './components/WebGPUBackdrop';
import { Navbar } from './components/Navbar';
import { HeroSection } from './components/HeroSection';
import { InteractiveModelLab } from './components/InteractiveModelLab';
import { HistoricalRecordSection } from './components/HistoricalRecordSection';
import { PrecisionDiagnosticSection } from './components/PrecisionDiagnosticSection';
import { FrameworkAndIntegritySection } from './components/FrameworkAndIntegritySection';
import { ReferencesModal } from './components/ReferencesModal';
import { PAPER_META } from './data/paperData';

export function App() {
  const [referencesOpen, setReferencesOpen] = useState(false);
  const [csvTriggerCount, setCsvTriggerCount] = useState(0);

  const scrollToSection = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });
  };

  const handleJumpToCsv = () => {
    setCsvTriggerCount((c) => c + 1);
    scrollToSection('model-lab');
  };

  return (
    <div className="relative min-h-screen bg-[#06080b] text-[#f3f5f7]">
      <WebGPUBackdrop />

      <div className="relative z-10">
        <Navbar
          onOpenReferences={() => setReferencesOpen(true)}
          onJumpToCsv={handleJumpToCsv}
        />

        <main>
          <HeroSection
            onOpenLab={() => scrollToSection('model-lab')}
            onOpenRecord={() => scrollToSection('empirical-record')}
          />
          <InteractiveModelLab externalModeSignal={csvTriggerCount} />
          <HistoricalRecordSection />
          <PrecisionDiagnosticSection />
          <FrameworkAndIntegritySection
            onOpenReferences={() => setReferencesOpen(true)}
          />
        </main>

        <footer className="relative z-10 py-10">
          <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 px-4 sm:px-6 lg:flex-row lg:items-center lg:px-8">
            <div>
              <div className="text-sm font-bold text-[#f3f5f7]">{PAPER_META.shortTitle}</div>
              <p className="mt-1 text-xs text-[#9aa5b5]">
                {PAPER_META.institution} · {PAPER_META.authors.join(', ')}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <a
                href="#top"
                className="inline-flex min-h-[44px] items-center rounded-lg border border-white/15 bg-white/[0.04] px-4 text-xs font-medium text-[#d3dbe6] backdrop-blur-md hover:border-white/30 hover:text-white"
              >
                Back to top
              </a>
              <button
                type="button"
                onClick={() => setReferencesOpen(true)}
                className="min-h-[44px] rounded-lg border border-white/15 bg-white/[0.04] px-4 text-xs font-medium text-[#d3dbe6] backdrop-blur-md hover:border-white/30 hover:text-white"
              >
                Academic References
              </button>
            </div>
          </div>
        </footer>
      </div>

      <ReferencesModal open={referencesOpen} onClose={() => setReferencesOpen(false)} />
    </div>
  );
}

export default App;
