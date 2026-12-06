import type { ClaimDecision } from '../types/claims';
import { formatInr, humanizeKey } from '../lib/format';
import { needsManualReview } from '../lib/decisionMeta';

export function Financials({ decision }: { decision: ClaimDecision }) {
  const provisional = needsManualReview(decision);
  const b = decision.deduction_breakdown;
  const rows = Object.entries(b).filter(([, v]) => v > 0).map(([k, v]) => ({ key: k, label: humanizeKey(k), amount: v, derived: false }));
  const itemised = rows.reduce((s, r) => s + r.amount, 0);
  const remainder = Math.round((decision.total_deductions - itemised) * 100) / 100;
  if (remainder > 0) rows.push({ key: 'excluded', label: 'Rejected or held line items', amount: remainder, derived: true });

  const claimed = decision.total_claimed || 0;
  const pct = (n: number) => (claimed > 0 ? Math.max(0, Math.min(100, (n / claimed) * 100)) : 0);
  const w = decision.si_waterfall_breakdown;
  const draws = [
    { label: 'Base sum insured', v: w.amount_from_base_si, left: w.updated_base_si },
    { label: 'Booster+', v: w.amount_from_booster, left: w.updated_booster },
    { label: 'ReAssure Forever pool', v: w.amount_from_forever, left: w.updated_forever_pool },
  ];

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <section className="border border-line rounded-lg bg-panel p-4" aria-labelledby="led-h">
        <h3 id="led-h" className="font-display text-[15px] font-medium m-0">From claimed to {provisional ? 'provisional payable' : 'payable'}</h3>
        <div className="mt-3 h-3 rounded-sm bg-sunken-2 flex overflow-hidden" role="img"
          aria-label={`Of ${formatInr(claimed)} claimed, ${formatInr(decision.total_payable)} payable and ${formatInr(decision.total_deductions)} deducted`}>
          <div className="bar-seg bg-brand h-full" style={{ width: `${pct(decision.total_payable)}%` }} />
          <div className="bar-seg bg-flag/70 h-full" style={{ width: `${pct(decision.total_deductions)}%` }} />
        </div>
        <table className="w-full mt-3 text-sm border-collapse">
          <caption className="sr-only">Deduction ledger in rupees</caption>
          <tbody>
            <tr><th scope="row" className="text-left font-medium py-1.5">Claimed</th><td className="text-right num py-1.5">{formatInr(decision.total_claimed)}</td></tr>
            {rows.map((r) => (
              <tr key={r.key} className="border-t border-line">
                <th scope="row" className="text-left font-normal text-ink-2 py-1.5">Less: {r.label.toLowerCase()}</th>
                <td className="text-right num py-1.5 text-flag">{`−${formatInr(r.amount)}`}</td>
              </tr>
            ))}
            {rows.length === 0 && (
              <tr className="border-t border-line"><th scope="row" className="text-left font-normal text-ink-3 py-1.5">No deductions applied</th><td /></tr>
            )}
            <tr className="border-t-2 border-ink">
              <th scope="row" className="text-left font-semibold py-2">{provisional ? 'Payable if approved as shown' : 'Payable'}</th>
              <td className="text-right num font-semibold py-2 text-brand-deep">{formatInr(decision.total_payable)}</td>
            </tr>
          </tbody>
        </table>
        {remainder > 0 && <p className="text-xs text-ink-3 m-0 mt-2">&ldquo;Rejected or held line items&rdquo; is total deductions minus the itemised deductions above, so every rupee reconciles.</p>}
      </section>

      <section className="border border-line rounded-lg bg-panel p-4" aria-labelledby="si-h">
        <h3 id="si-h" className="font-display text-[15px] font-medium m-0">Sum insured drawn</h3>
        <table className="w-full mt-3 text-sm border-collapse">
          <caption className="sr-only">Sum insured pools drawn by this claim and balance remaining</caption>
          <thead>
            <tr className="text-xs text-ink-3 text-left">
              <th scope="col" className="font-semibold py-1">Pool</th>
              <th scope="col" className="font-semibold py-1 text-right">Drawn</th>
              <th scope="col" className="font-semibold py-1 text-right">Remaining</th>
            </tr>
          </thead>
          <tbody>
            {draws.map((d) => (
              <tr key={d.label} className="border-t border-line">
                <th scope="row" className="text-left font-normal py-1.5">{d.label}</th>
                <td className="text-right num py-1.5">{formatInr(d.v)}</td>
                <td className="text-right num py-1.5 text-ink-2">{formatInr(d.left)}</td>
              </tr>
            ))}
            <tr className="border-t-2 border-ink">
              <th scope="row" className="text-left font-semibold py-2">Total paid from pools</th>
              <td className="text-right num font-semibold py-2">{formatInr(w.total_paid)}</td>
              <td />
            </tr>
          </tbody>
        </table>
        <p className="text-xs text-ink-3 m-0 mt-2">
          {provisional
            ? 'Balances show the engine’s projection. They are not committed until the review is resolved.'
            : `Claimed amount not paid by the pools: ${formatInr(w.shortfall)}.`}
        </p>
      </section>
    </div>
  );
}
