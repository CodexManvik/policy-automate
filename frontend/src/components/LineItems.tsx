import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import type { ClaimDecision, LineItemDecision } from '../types/claims';
import { metaFor } from '../lib/decisionMeta';
import { EVALUATION_LABEL, outcomeOf } from '../lib/gates';
import { formatInr, formatPercent, humanizeKey } from '../lib/format';
import { StatusChip } from './ui';

export function LineItems({ decision }: { decision: ClaimDecision }) {
  const items = decision.line_items ?? [];
  if (items.length === 0) {
    return <p className="text-sm text-ink-3 m-0 p-4 border border-line rounded-lg bg-panel">The engine returned no line-item decisions for this claim.</p>;
  }
  return (
    <div className="border border-line rounded-lg bg-panel overflow-hidden">
      <div className="hidden md:grid grid-cols-[minmax(0,1fr)_150px_110px_110px_110px_72px_20px] gap-x-3 px-4 py-2 bg-sunken border-b border-line text-xs font-semibold text-ink-2">
        <span>Line item</span><span>Decision</span><span className="text-right">Claimed</span><span className="text-right">Admissible</span><span className="text-right">Payable</span><span className="text-right">Conf.</span><span />
      </div>
      <ul className="m-0 p-0 list-none divide-y divide-line">
        {items.map((li) => <Row key={li.line_item_id} li={li} />)}
      </ul>
      <div className="grid grid-cols-3 md:grid-cols-[minmax(0,1fr)_150px_110px_110px_110px_72px_20px] gap-x-3 px-4 py-3 bg-sunken border-t border-line text-sm font-semibold">
        <span className="col-span-3 md:col-span-1">Total, {items.length} {items.length === 1 ? 'item' : 'items'}</span>
        <span className="hidden md:block" />
        <Amt label="Claimed" v={decision.total_claimed} />
        <Amt label="Admissible" v={decision.total_admissible} />
        <Amt label="Payable" v={decision.total_payable} strong />
      </div>
    </div>
  );
}

function Amt({ label, v, strong }: { label: string; v: number; strong?: boolean }) {
  return (
    <span className={`md:text-right num ${strong ? 'text-brand-deep' : ''}`}>
      <span className="md:hidden block text-[11px] font-medium text-ink-3">{label}</span>
      {formatInr(v)}
    </span>
  );
}

function Row({ li }: { li: LineItemDecision }) {
  const meta = metaFor(li.decision);
  const problems = (li.decision_trace ?? []).filter((t) => outcomeOf(t.evaluation) !== 'pass' && t.evaluation !== 'NOT_APPLICABLE');
  const expandable = li.deductions.length > 0 || !!li.review_reason || problems.length > 0;
  const [open, setOpen] = useState(li.deductions.length > 0 || li.manual_review_required);
  const id = `li-${li.line_item_id}`;
  return (
    <li>
      <button type="button" disabled={!expandable} aria-expanded={expandable ? open : undefined} aria-controls={id} onClick={() => setOpen(!open)}
        className="w-full text-left px-4 py-3 grid grid-cols-3 md:grid-cols-[minmax(0,1fr)_150px_110px_110px_110px_72px_20px] gap-x-3 gap-y-2 items-start hover:bg-sunken disabled:hover:bg-transparent disabled:cursor-default">
        <span className="col-span-3 md:col-span-1 min-w-0">
          <span className="block text-sm font-medium">{li.description}</span>
          <span className="block font-mono text-[11px] text-ink-3">{li.line_item_id}</span>
        </span>
        <span className="col-span-3 md:col-span-1"><StatusChip tone={meta.tone}>{meta.label}</StatusChip></span>
        <Amt label="Claimed" v={li.claimed_amount} />
        <Amt label="Admissible" v={li.admissible_amount} />
        <Amt label="Payable" v={li.payable_amount} strong />
        <span className="hidden md:block text-right num text-sm text-ink-2">{formatPercent(li.confidence_score)}</span>
        <span className="hidden md:block text-ink-3">{expandable ? (open ? <ChevronDown aria-hidden size={16} /> : <ChevronRight aria-hidden size={16} />) : null}</span>
      </button>
      {open && expandable && (
        <div id={id} className="px-4 pb-4 md:pl-8 space-y-3">
          {li.review_reason && (
            <p className="m-0 text-sm text-ink-2 max-w-[68ch]"><span className="font-semibold text-ink">{li.decision === 'REJECTED' ? 'Reason for rejection: ' : li.manual_review_required ? 'Why a reviewer is needed: ' : 'Note: '}</span>{li.review_reason}</p>
          )}
          {li.deductions.length > 0 && (
            <table className="w-full text-sm border-collapse">
              <caption className="sr-only">Deductions applied to {li.description}</caption>
              <thead>
                <tr className="text-xs text-ink-3 text-left">
                  <th scope="col" className="font-semibold py-1 pr-3">Deduction</th>
                  <th scope="col" className="font-semibold py-1 pr-3 hidden sm:table-cell">Rule</th>
                  <th scope="col" className="font-semibold py-1 text-right">Amount</th>
                </tr>
              </thead>
              <tbody>
                {li.deductions.map((d, i) => (
                  <tr key={i} className="border-t border-line align-top">
                    <td className="py-2 pr-3">
                      <span className="font-medium">{humanizeKey(d.deduction_type)}</span>
                      <span className="block text-xs text-ink-3 max-w-[60ch]">{d.reason}</span>
                    </td>
                    <td className="py-2 pr-3 font-mono text-[11px] text-ink-3 hidden sm:table-cell">{d.rule_id}</td>
                    <td className="py-2 text-right num whitespace-nowrap">{formatInr(d.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
          {problems.length > 0 && (
            <div>
              <p className="m-0 mb-1 text-xs font-semibold text-ink-2">Rules that did not pass cleanly</p>
              <ul className="m-0 p-0 list-none space-y-1.5">
                {problems.map((t, i) => (
                  <li key={i} className="text-sm flex flex-wrap gap-x-2 items-baseline">
                    <StatusChip tone={outcomeOf(t.evaluation)}>{EVALUATION_LABEL[t.evaluation] ?? t.evaluation}</StatusChip>
                    <span className="font-medium">{t.rule_name}</span>
                    <span className="text-ink-2 max-w-[60ch]">{t.reason}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
      )}
    </li>
  );
}
