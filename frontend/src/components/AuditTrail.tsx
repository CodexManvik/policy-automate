import { useMemo, useState } from 'react';
import { Download, ExternalLink } from 'lucide-react';
import type { ClaimContext, ClaimDecision, DecisionTrace } from '../types/claims';
import { BASE_URL } from '../services/adjudicationApi';
import { EVALUATION_LABEL, GATES, outcomeOf } from '../lib/gates';
import { formatPercent } from '../lib/format';
import { StatusChip } from './ui';
import { inputCls } from './uiTokens';

function time(ts: string | undefined): string {
  if (!ts) return '—';
  const d = new Date(ts.replace(' ', 'T'));
  return Number.isNaN(d.getTime()) ? ts : d.toISOString().slice(11, 19) + 'Z';
}

interface Props { decision: ClaimDecision; trace: DecisionTrace[]; context: ClaimContext; submittedAt: Date | null }

export function AuditTrail({ decision, trace, context, submittedAt }: Props) {
  const [gate, setGate] = useState('all');
  const [onlyIssues, setOnlyIssues] = useState(false);
  const toolCalls = decision.line_items.flatMap((l) => (l.tool_calls ?? []).map((t) => ({ ...t, item: l.line_item_id })));
  const rows = useMemo(() => trace.filter((t) =>
    (gate === 'all' || t.gate === gate) && (!onlyIssues || (outcomeOf(t.evaluation) !== 'pass' && t.evaluation !== 'NOT_APPLICABLE'))), [trace, gate, onlyIssues]);
  const first = trace[0]?.timestamp; const last = trace[trace.length - 1]?.timestamp;

  const exportJson = () => {
    const blob = new Blob([JSON.stringify({ request: context, decision }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = `${decision.claim_id}-adjudication-record.json`; a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-4">
      <section className="border border-line rounded-lg bg-panel p-4" aria-labelledby="rec-h">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="rec-h" className="font-display text-[15px] font-medium m-0">Decision record</h3>
          <div className="flex gap-2">
            {decision.graph_filename && (
              <a href={`${BASE_URL}/graphs/${decision.graph_filename}`} target="_blank" rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-line-strong text-sm font-semibold text-brand hover:bg-brand-tint">
                <ExternalLink aria-hidden size={14} /> Trace graph<span className="sr-only"> (opens in a new tab)</span>
              </a>
            )}
            <button type="button" onClick={exportJson} className="inline-flex items-center gap-1.5 h-8 px-2.5 rounded-md border border-line-strong text-sm font-semibold text-brand hover:bg-brand-tint">
              <Download aria-hidden size={14} /> Export JSON
            </button>
          </div>
        </div>
        <dl className="m-0 mt-3 grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3 text-sm">
          <Item k="Claim ID" v={decision.claim_id} mono />
          <Item k="Rule set version" v={context.product_json_version} mono />
          <Item k="Submitted (this browser)" v={submittedAt ? submittedAt.toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'medium' }) : '—'} />
          <Item k="Engine run time (UTC)" v={first && last ? (time(first) === time(last) ? time(first) : `${time(first)} to ${time(last)}`) : '—'} />
          <Item k="Rules evaluated" v={String(trace.length)} />
          <Item k="Tool calls" v={String(toolCalls.length)} />
          <Item k="Engine confidence" v={formatPercent(decision.confidence_score)} />
          <Item k="Manual review" v={decision.manual_review_required ? 'Required' : 'Not required'} />
        </dl>
      </section>

      <section className="border border-line rounded-lg bg-panel" aria-labelledby="trace-h">
        <div className="flex flex-wrap items-end gap-3 p-4 border-b border-line">
          <h3 id="trace-h" className="font-display text-[15px] font-medium m-0 mr-auto">Rule evaluations <span className="text-ink-3 font-sans text-sm num">({rows.length} of {trace.length})</span></h3>
          <label className="text-xs font-semibold text-ink-2">Gate
            <select value={gate} onChange={(e) => setGate(e.target.value)} className={inputCls + ' mt-1 block w-auto'}>
              <option value="all">All gates</option>
              {GATES.map((g) => <option key={g.key} value={g.key}>{g.number}. {g.name}</option>)}
            </select>
          </label>
          <label className="inline-flex items-center gap-2 text-sm h-[34px]">
            <input type="checkbox" checked={onlyIssues} onChange={(e) => setOnlyIssues(e.target.checked)} className="size-4 accent-brand" />
            Only rules needing attention
          </label>
        </div>
        {rows.length === 0 ? (
          <p className="m-0 p-4 text-sm text-ink-3">No rule evaluations match these filters.</p>
        ) : (
          <div className="overflow-x-auto scroll-y max-h-[560px]">
            <table className="w-full text-sm border-collapse min-w-[720px]">
              <thead className="sticky top-0 bg-sunken text-xs text-ink-2 text-left">
                <tr>
                  <th scope="col" className="font-semibold px-4 py-2 w-12">Step</th>
                  <th scope="col" className="font-semibold py-2 pr-3 w-24">Time (UTC)</th>
                  <th scope="col" className="font-semibold py-2 pr-3 w-32">Gate</th>
                  <th scope="col" className="font-semibold py-2 pr-3">Rule and reason</th>
                  <th scope="col" className="font-semibold py-2 pr-3 w-36">Result</th>
                  <th scope="col" className="font-semibold py-2 pr-4 w-16 text-right">Conf.</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((t, i) => (
                  <tr key={`${t.step}-${i}`} className="border-t border-line align-top">
                    <td className="px-4 py-2 num text-ink-3">{t.step}</td>
                    <td className="py-2 pr-3 num text-ink-3">{time(t.timestamp)}</td>
                    <td className="py-2 pr-3 text-ink-2">{GATES.find((g) => g.key === t.gate)?.name ?? t.gate}</td>
                    <td className="py-2 pr-3">
                      <span className="font-medium">{t.rule_name}</span> <span className="font-mono text-[11px] text-ink-3">{t.rule_id}</span>
                      <span className="block text-ink-2 max-w-[60ch]">{t.reason}</span>
                      {t.source_section && <span className="block text-xs text-ink-3">Policy section {t.source_section}</span>}
                    </td>
                    <td className="py-2 pr-3"><StatusChip tone={outcomeOf(t.evaluation)}>{EVALUATION_LABEL[t.evaluation] ?? t.evaluation}</StatusChip></td>
                    <td className="py-2 pr-4 text-right num text-ink-2">{formatPercent(t.confidence)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {toolCalls.length > 0 && (
        <section className="border border-line rounded-lg bg-panel p-4" aria-labelledby="tc-h">
          <h3 id="tc-h" className="font-display text-[15px] font-medium m-0 mb-2">Tool calls</h3>
          <ul className="m-0 p-0 list-none space-y-1.5 text-sm">
            {toolCalls.map((t, i) => (
              <li key={i}><span className="font-mono text-xs">{t.tool_name}</span> <span className="text-ink-3">({t.item})</span>: <span className="text-ink-2">{t.success ? t.result_summary : `Failed: ${t.error_message ?? t.result_summary}`}</span></li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Item({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-3">{k}</dt>
      <dd className={`m-0 break-words ${mono ? 'font-mono text-[13px]' : 'num'}`}>{v}</dd>
    </div>
  );
}
