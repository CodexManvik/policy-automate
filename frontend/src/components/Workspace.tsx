import { useEffect, useState } from 'react';
import { RefreshCw, CircleAlert, ClipboardList, WifiOff } from 'lucide-react';
import type { ClaimContext, ClaimDecision, DecisionTrace } from '../types/claims';
import { BASE_URL } from '../services/adjudicationApi';
import { buildGateResults, GATES, type RunPhase } from '../lib/gates';
import type { AiSummaryState } from '../hooks/useAiSummary';
import { ClaimSummary } from './ClaimSummary';
import { GateList, GateStrip } from './GatePipeline';
import { Verdict } from './Verdict';
import { LineItems } from './LineItems';
import { Financials } from './Financials';
import { AuditTrail } from './AuditTrail';
import { AiSummary } from './AiSummary';

type Tab = 'gates' | 'items' | 'money' | 'audit';

interface Props {
  context: ClaimContext;
  phase: RunPhase;
  liveTraces: DecisionTrace[];
  decision: ClaimDecision | null;
  error: string | null;
  submittedAt: Date | null;
  stale: boolean;
  ai: AiSummaryState;
  onRetry: () => void;
}

function describeError(message: string): { title: string; body: string } {
  if (/failed to fetch|networkerror|load failed|network request failed/i.test(message)) {
    return { title: 'Cannot reach the adjudication service', body: `No response from ${BASE_URL}. Check that the backend is running and that CORS allows this origin, then retry.` };
  }
  if (/^Server error 5\d\d/.test(message)) return { title: 'The adjudication service failed', body: message };
  if (/^Server error 4\d\d/.test(message)) return { title: 'The claim was not accepted', body: message };
  return { title: 'Adjudication did not finish', body: message };
}

export function Workspace({ context, phase, liveTraces, decision, error, submittedAt, stale, ai, onRetry }: Props) {
  const [tab, setTab] = useState<Tab>('gates');
  const traces = decision?.decision_trace?.length ? decision.decision_trace : liveTraces;
  const gates = buildGateResults(traces, phase);
  const active = gates.find((g) => g.state === 'running');

  // Tabs: always open on the gate view for a new run.
  useEffect(() => {
    if (phase === 'running') { const t = setTimeout(() => setTab('gates'), 0); return () => clearTimeout(t); }
  }, [phase]);

  const tabs: { id: Tab; label: string; count?: number }[] = [
    { id: 'gates', label: 'Gates' },
    { id: 'items', label: 'Line items', count: decision?.line_items.length },
    { id: 'money', label: 'Financials' },
    { id: 'audit', label: 'Audit trail', count: decision?.decision_trace?.length },
  ];
  const showTabs = phase === 'done' && !!decision;

  const onTabKey = (e: React.KeyboardEvent, i: number) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft' && e.key !== 'Home' && e.key !== 'End') return;
    e.preventDefault();
    const n = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (i + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
    setTab(tabs[n].id);
    document.getElementById(`tab-${tabs[n].id}`)?.focus();
  };

  return (
    <div className="flex flex-col gap-4">
      <ClaimSummary context={context} />

      <section className="border border-line rounded-lg bg-panel p-4" aria-labelledby="run-h">
        {phase === 'done' && decision ? (
          <Verdict decision={decision} stale={stale} />
        ) : (
          <>
            <h2 id="run-h" className="font-display text-xl font-medium m-0">
              {phase === 'running' ? 'Adjudicating' : phase === 'error' ? 'Adjudication failed' : 'No decision yet'}
            </h2>
            {phase === 'idle' && (
              <p className="m-0 mt-1 text-sm text-ink-2 max-w-[68ch]">
                Check the claim above, then choose <strong className="font-semibold">Run adjudication</strong>. The claim passes through seven gates in turn, and each result appears here as it is decided.
              </p>
            )}
            {phase === 'running' && (
              <p role="status" className="m-0 mt-1 text-sm text-ink-2 flex items-center gap-2">
                <RefreshCw aria-hidden size={14} className="spin text-brand" />
                {active ? `Checking gate ${active.def.number}, ${active.def.name.toLowerCase()}. ${traces.length} rules evaluated so far.` : 'Waiting for the engine to start.'}
              </p>
            )}
            {phase === 'error' && error && (() => {
              const e = describeError(error);
              return (
                <div role="alert" className="mt-2 rounded-md border border-fail/40 bg-fail-tint p-3 text-sm">
                  <p className="m-0 font-semibold text-fail flex items-center gap-2">
                    {/failed to fetch|network/i.test(error) ? <WifiOff aria-hidden size={16} /> : <CircleAlert aria-hidden size={16} />}{e.title}
                  </p>
                  <p className="m-0 mt-1 text-ink-2 max-w-[68ch] break-words">{e.body}</p>
                  <p className="m-0 mt-1 text-ink-2">{traces.length > 0 ? `${traces.length} rules were evaluated before the failure, and no decision was produced. Nothing was paid or recorded.` : 'No decision was produced. Nothing was paid or recorded.'}</p>
                  <button type="button" onClick={onRetry} className="mt-2 inline-flex items-center gap-1.5 h-8 px-3 rounded-md bg-fail text-white text-sm font-semibold hover:brightness-110">
                    <RefreshCw aria-hidden size={14} /> Retry
                  </button>
                </div>
              );
            })()}
          </>
        )}
        <div className="mt-4"><GateStrip gates={gates} /></div>
        {phase === 'idle' && (
          <p className="m-0 mt-3 text-xs text-ink-3 flex items-center gap-1.5"><ClipboardList aria-hidden size={13} />Gates: {GATES.map((g) => g.name).join(', ')}.</p>
        )}
      </section>

      {phase === 'done' && decision && <AiSummary state={ai} />}

      {showTabs ? (
        <div>
          <div role="tablist" aria-label="Decision detail" className="flex gap-1 border-b border-line overflow-x-auto scroll-y">
            {tabs.map((t, i) => (
              <button key={t.id} id={`tab-${t.id}`} role="tab" type="button" aria-selected={tab === t.id} aria-controls={`panel-${t.id}`}
                tabIndex={tab === t.id ? 0 : -1} onClick={() => setTab(t.id)} onKeyDown={(e) => onTabKey(e, i)}
                className={`px-3.5 py-2.5 text-sm font-semibold whitespace-nowrap border-b-2 -mb-px ${tab === t.id ? 'border-brand text-brand-deep' : 'border-transparent text-ink-2 hover:text-ink hover:bg-sunken'}`}>
                {t.label}{t.count != null && <span className="ml-1.5 text-xs font-medium text-ink-3 num">{t.count}</span>}
              </button>
            ))}
          </div>
          <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`} tabIndex={0} className="pt-4">
            {tab === 'gates' && <GateList gates={gates} autoOpenProblems />}
            {tab === 'items' && decision && <LineItems decision={decision} />}
            {tab === 'money' && decision && <Financials decision={decision} />}
            {tab === 'audit' && decision && <AuditTrail decision={decision} context={context} submittedAt={submittedAt} />}
          </div>
        </div>
      ) : (
        <div>
          <h3 className="font-display text-[15px] font-medium m-0 mb-2">Gate detail</h3>
          <GateList gates={gates} autoOpenProblems={false} />
        </div>
      )}
    </div>
  );
}
