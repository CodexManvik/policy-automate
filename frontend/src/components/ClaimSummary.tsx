import type { ClaimContext } from '../types/claims';
import { formatDate, formatInr } from '../lib/format';

function Item({ k, v, mono }: { k: string; v: string; mono?: boolean }) {
  return (
    <div className="min-w-0">
      <dt className="text-xs text-ink-3">{k}</dt>
      <dd className={`m-0 text-sm break-words ${mono ? 'font-mono text-[13px]' : 'num'}`}>{v}</dd>
    </div>
  );
}

export function ClaimSummary({ context }: { context: ClaimContext }) {
  const { policy, member, network, line_items: items } = context;
  const total = items.reduce((s, l) => s + (l.claimed_amount || 0), 0);
  const first = items[0];
  return (
    <section className="border border-line rounded-lg bg-panel p-4" aria-labelledby="sum-h">
      <h2 id="sum-h" className="font-display text-[15px] font-medium m-0">Claim summary</h2>
      <dl className="m-0 mt-3 grid grid-cols-2 md:grid-cols-4 gap-x-6 gap-y-3">
        <Item k="Claim" v={context.claim_id} mono />
        <Item k="Member" v={`${member.name}, ${member.age} (${member.relationship})`} />
        <Item k="Member ID" v={member.member_id} mono />
        <Item k="Policy" v={`${policy.policy_id} · ${policy.variant}`} />
        <Item k="Policy status" v={policy.status === 'Active' && policy.premium_paid ? 'Active, premium paid' : `${policy.status}${policy.premium_paid ? '' : ', premium unpaid'}`} />
        <Item k="Policy term" v={`${formatDate(policy.policy_start_date)} to ${formatDate(policy.policy_end_date)}`} />
        <Item k="Base sum insured" v={formatInr(policy.base_sum_insured)} />
        <Item k="Co-payment" v={`${policy.co_payment_percent ?? 0}%`} />
        <Item k="Provider" v={`${network.provider_name} (${network.provider_type})`} />
        <Item k="Admission" v={first?.admission_date ? `${formatDate(first.admission_date)} to ${formatDate(first.discharge_date)}` : 'Not provided'} />
        <Item k={`Billed, ${items.length} ${items.length === 1 ? 'line' : 'lines'}`} v={formatInr(total)} />
        <Item k="Declared PED" v={member.ped_declarations?.length ? member.ped_declarations.join(', ') : 'None'} />
      </dl>
    </section>
  );
}
