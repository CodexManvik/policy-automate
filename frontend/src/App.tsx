import { useEffect, useMemo, useState } from 'react';
import { ShieldPlus, Play, RotateCcw, ChevronDown, ChevronRight } from 'lucide-react';
import { useClaimContext } from './hooks/useClaimContext';
import { useAdjudication } from './hooks/useAdjudication';
import { useAiSummary } from './hooks/useAiSummary';
import { ClaimInputPanel } from './components/ClaimInputPanel';
import { DocumentUpload } from './components/DocumentUpload';
import { Workspace } from './components/Workspace';
import { ErrorBoundary } from './components/ErrorBoundary';
import type { RunPhase } from './lib/gates';

export default function App() {
  const claim = useClaimContext();
  const { context, handlePresetChange, syncFromDb, updateLineItem } = claim;
  const { decision, liveTraces, loading, error, submitStream, reset } = useAdjudication();

  const [memberSearchId, setMemberSearchId] = useState(context.member.member_id);
  const [submittedAt, setSubmittedAt] = useState<Date | null>(null);
  const [submittedKey, setSubmittedKey] = useState<string | null>(null);
  // On narrow screens the inputs collapse once a run starts so the result is what you see.
  const [inputOpen, setInputOpen] = useState(true);

  // Keep the ledger lookup box in step with the loaded member.
  useEffect(() => {
    const t = setTimeout(() => setMemberSearchId(context.member.member_id), 0);
    return () => clearTimeout(t);
  }, [context.member.member_id]);

  const contextKey = useMemo(() => JSON.stringify(context), [context]);
  const phase: RunPhase = loading ? 'running' : decision ? 'done' : error ? 'error' : 'idle';
  const stale = phase === 'done' && submittedKey !== null && submittedKey !== contextKey;
  const ai = useAiSummary(phase === 'done' ? decision : null);

  const run = () => {
    setSubmittedAt(new Date());
    setSubmittedKey(contextKey);
    void submitStream(context);
    setInputOpen(false);
    if (window.matchMedia('(max-width: 1023px)').matches) {
      setTimeout(() => document.getElementById('workspace')?.scrollIntoView({ block: 'start' }), 50);
    }
  };
  const clearRun = () => { reset(); setSubmittedKey(null); setSubmittedAt(null); };
  const choosePreset = (name: string) => { clearRun(); handlePresetChange(name); };
  const sync = () => { clearRun(); void syncFromDb(memberSearchId.trim()); };

  return (
    <div className="min-h-screen lg:h-screen lg:overflow-hidden flex flex-col">
      <a href="#workspace" className="skip-link">Skip to results</a>
      <header className="h-14 shrink-0 border-b border-line bg-panel px-4 sm:px-6 flex items-center gap-3 sticky top-0 z-20">
        <ShieldPlus aria-hidden size={22} className="text-brand" strokeWidth={2} />
        <div className="flex items-baseline gap-2 min-w-0">
          <span className="font-display font-semibold text-[17px] truncate">Claims review console</span>
          <span className="text-sm text-ink-3 hidden sm:inline truncate">Niva Bupa ReAssure 3.0</span>
        </div>
      </header>

      <div className="flex-1 min-h-0 grid grid-cols-[minmax(0,1fr)] lg:grid-cols-[400px_minmax(0,1fr)] lg:grid-rows-[minmax(0,1fr)]">
        <aside aria-label="Claim input" className="lg:overflow-y-auto scroll-y border-b lg:border-b-0 lg:border-r border-line bg-canvas">
          <div className="p-4 flex flex-col gap-3">
            <button type="button" aria-expanded={inputOpen} aria-controls="claim-inputs" onClick={() => setInputOpen(!inputOpen)}
              className="lg:hidden flex items-center justify-between h-11 px-3 rounded-md border border-line-strong bg-panel font-semibold text-sm">
              Claim inputs {inputOpen ? <ChevronDown aria-hidden size={16} /> : <ChevronRight aria-hidden size={16} />}
            </button>
            <div id="claim-inputs" className={`${inputOpen ? 'flex' : 'hidden'} lg:flex flex-col gap-3`}>
              <ClaimInputPanel claim={claim} memberSearchId={memberSearchId} onMemberSearchId={setMemberSearchId}
                onPreset={choosePreset} onSync={sync} disabled={loading} />
              <DocumentUpload updateLineItem={updateLineItem} />
            </div>
            <div className="sticky bottom-0 -mx-4 px-4 py-3 bg-canvas/95 border-t border-line flex gap-2">
              <button type="button" onClick={run} disabled={loading}
                className="flex-1 h-11 inline-flex items-center justify-center gap-2 rounded-md bg-brand text-white font-semibold hover:bg-brand-deep disabled:opacity-60">
                <Play aria-hidden size={16} fill="currentColor" />
                {loading ? 'Adjudicating' : decision || error ? 'Run adjudication again' : 'Run adjudication'}
              </button>
              {(decision || error) && !loading && (
                <button type="button" onClick={clearRun} className="h-11 px-3 inline-flex items-center gap-1.5 rounded-md border border-line-strong text-ink-2 font-semibold hover:bg-sunken">
                  <RotateCcw aria-hidden size={15} /> Clear
                </button>
              )}
            </div>
          </div>
        </aside>

        <main id="workspace" tabIndex={-1} className="lg:overflow-y-auto scroll-y p-4 sm:p-6">
          <div className="max-w-[1000px] mx-auto">
            <ErrorBoundary label="Results">
              <Workspace context={context} phase={phase} liveTraces={liveTraces} decision={decision} error={error}
                submittedAt={submittedAt} stale={stale} ai={ai} onRetry={run} />
            </ErrorBoundary>
          </div>
        </main>
      </div>
    </div>
  );
}
