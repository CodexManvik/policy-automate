import { ClipboardCheck } from 'lucide-react';
import type { ClaimDecision } from '../types/claims';
import { metaFor, needsManualReview } from '../lib/decisionMeta';
import { formatInr, formatPercent } from '../lib/format';
import { StatusChip } from './ui';

function routing(d: ClaimDecision): string {
  if (needsManualReview(d)) return 'Refer to manual review';
  if (d.claim_decision === 'REJECTED') return 'Reject automatically';
  return 'Pay automatically';
}

export function Verdict({ decision, stale }: { decision: ClaimDecision; stale: boolean }) {
  const meta = metaFor(decision.claim_decision);
  const review = needsManualReview(decision);
  return (
    <div className="verdict-in">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
        <h2 className="font-display text-xl font-medium m-0">Decision</h2>
        <StatusChip tone={meta.tone} size="md">{meta.label}</StatusChip>
        <span className="font-mono text-xs text-ink-3">{decision.claim_id}</span>
      </div>
      {stale && (
        <p role="status" className="mt-2 mb-0 text-sm bg-flag-tint text-flag border border-flag/30 rounded-md px-3 py-2">
          You changed the claim after this decision was made. Run adjudication again to refresh it.
        </p>
      )}
      <dl className="m-0 mt-4 grid grid-cols-2 sm:grid-cols-4 gap-x-6 gap-y-3">
        <Fig k="Claimed" v={formatInr(decision.total_claimed)} />
        <Fig k="Admissible" v={formatInr(decision.total_admissible)} />
        <Fig k={review ? 'Not payable yet' : 'Deductions'} v={formatInr(decision.total_deductions)} />
        <Fig k={review ? 'Provisional payable' : 'Payable'} v={formatInr(decision.total_payable)} strong />
      </dl>
      <p className="m-0 mt-3 text-sm text-ink-2">
        <span className="font-semibold text-ink">{routing(decision)}.</span>{' '}
        Engine confidence <span className="num">{formatPercent(decision.confidence_score)}</span>.
      </p>
      {!review && <Reasons decision={decision} />}
      {review && <ReviewQueue decision={decision} />}
    </div>
  );
}

function Fig({ k, v, strong }: { k: string; v: string; strong?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-3">{k}</dt>
      <dd className={`m-0 num font-display ${strong ? 'text-2xl font-semibold text-brand-deep' : 'text-lg font-medium text-ink'}`}>{v}</dd>
    </div>
  );
}

function ReviewQueue({ decision }: { decision: ClaimDecision }) {
  const meta = metaFor(decision.claim_decision);
  const flagged = decision.line_items.filter((l) => l.manual_review_required || metaFor(l.decision).isReview);
  return (
    <section aria-labelledby="queue-h" className="mt-4 rounded-lg border border-review/40 bg-review-tint p-4">
      <h3 id="queue-h" className="m-0 flex items-center gap-2 font-display text-[15px] font-semibold text-review">
        <ClipboardCheck aria-hidden size={18} /> In manual review queue: {meta.isReview ? meta.label.toLowerCase() : 'engine referral'}
      </h3>
      <p className="m-0 mt-1 text-sm text-ink-2 max-w-[68ch]">
        The engine did not settle this claim automatically. A reviewer has to decide it. The payable amount above is provisional.
      </p>
      {flagged.length > 0 && (
        <ul className="m-0 mt-3 p-0 list-none space-y-2">
          {flagged.map((l) => (
            <li key={l.line_item_id} className="text-sm">
              <span className="font-medium">{l.description}</span> <span className="font-mono text-[11px] text-ink-3">{l.line_item_id}</span>
              {l.review_reason && <span className="block text-ink-2 max-w-[68ch]">{l.review_reason}</span>}
              <span className="block text-xs text-ink-3 num">Line confidence {formatPercent(l.confidence_score)}</span>
            </li>
          ))}
        </ul>
      )}
      {flagged.length === 0 && decision.review_reasons.length > 0 && (
        <ul className="m-0 mt-3 pl-5 text-sm text-ink-2">{decision.review_reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
      )}
    </section>
  );
}

/** Strip the "[LI-001] " style prefix and drop repeats so each reason shows once. */
function Reasons({ decision }: { decision: ClaimDecision }) {
  const seen = new Set<string>();
  const reasons = (decision.review_reasons ?? []).map((r) => r.replace(/^\[[^\]]*\]\s*/, '')).filter((r) => r && !seen.has(r) && !!seen.add(r));
  if (reasons.length === 0) return null;
  return (
    <div className="mt-3">
      <h3 className="m-0 text-sm font-semibold">{decision.claim_decision === 'REJECTED' ? 'Why it was rejected' : 'What reduced or excluded the claim'}</h3>
      <ul className="m-0 mt-1 pl-5 text-sm text-ink-2 max-w-[68ch]">{reasons.map((r, i) => <li key={i}>{r}</li>)}</ul>
    </div>
  );
}
