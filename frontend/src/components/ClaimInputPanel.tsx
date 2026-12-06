import { useState } from 'react';
import { Search, RefreshCw, ShieldCheck, User, History, Receipt, Trash2, Plus, TriangleAlert } from 'lucide-react';
import type { UseClaimContextReturn } from '../hooks/useClaimContext';
import { PRESETS } from '../data/presets';
import { PRESET_LABELS } from '../data/presetLabels';
import { Disclosure, Field } from './ui';
import { inputCls } from './uiTokens';
import { formatDate } from '../lib/format';

interface Props {
  claim: UseClaimContextReturn;
  memberSearchId: string;
  onMemberSearchId: (v: string) => void;
  onPreset: (name: string) => void;
  onSync: () => void;
  disabled: boolean;
}

export function ClaimInputPanel({ claim, memberSearchId, onMemberSearchId, onPreset, onSync, disabled }: Props) {
  const {
    context, activePreset, endType, endVal, syncing, syncError, setEndType, setEndVal,
    updatePolicy, updateMember, updateLiveHealthy, updateCashBagPlus, updateBenefitBalance,
    toggleRenewalSimulation, updateLineItem, addEndorsement, removeEndorsement,
  } = claim;
  const [endError, setEndError] = useState<string | null>(null);
  const li = context.line_items[0];

  return (
    <div className="flex flex-col gap-3">
      <section className="border border-line rounded-lg bg-panel p-4" aria-labelledby="sel-h">
        <h2 id="sel-h" className="font-display text-[15px] font-medium m-0 mb-3">Claim file</h2>
        <Field label="Synthetic test claim" hint="Demo scenarios only. No real patient data.">
          {(id) => (
            <select id={id} value={activePreset} onChange={(e) => onPreset(e.target.value)} disabled={disabled} className={inputCls + ' font-sans'}>
              {Object.entries(PRESETS).map(([key, p]) => (
                <option key={key} value={key}>
                  {p.member.member_id} · {PRESET_LABELS[key] ?? p.claim_id}
                </option>
              ))}
            </select>
          )}
        </Field>
        <form
          className="mt-3 flex items-end gap-2"
          onSubmit={(e) => { e.preventDefault(); onSync(); }}
        >
          <div className="flex-1">
            <Field label="Load member from ledger">
              {(id) => (
                <input id={id} type="text" value={memberSearchId} onChange={(e) => onMemberSearchId(e.target.value)}
                  placeholder="MEM-9921" autoComplete="off" spellCheck={false} className={inputCls + ' font-mono text-[13px]'} />
              )}
            </Field>
          </div>
          <button type="submit" disabled={syncing || disabled || !memberSearchId.trim()}
            className="h-[34px] px-3 inline-flex items-center gap-1.5 rounded-md border border-brand text-brand text-sm font-semibold hover:bg-brand-tint disabled:opacity-50 disabled:border-line-strong disabled:text-ink-3">
            {syncing ? <RefreshCw aria-hidden size={14} className="spin" /> : <Search aria-hidden size={14} />}
            {syncing ? 'Loading' : 'Load'}
          </button>
        </form>
        {syncError && (
          <p role="alert" className="mt-2 text-xs text-fail flex gap-1.5 items-start">
            <TriangleAlert aria-hidden size={14} className="mt-px shrink-0" />
            <span>Could not load from ledger: {syncError}</span>
          </p>
        )}
      </section>

      <Disclosure title="Policy" icon={<ShieldCheck size={16} />} summary={`${context.policy.variant} · ${context.policy.policy_id}`} defaultOpen>
        <Field label="Policy ID">{(id) => <input id={id} className={inputCls} value={context.policy.policy_id} onChange={(e) => updatePolicy('policy_id', e.target.value)} />}</Field>
        <Field label="Variant">
          {(id) => (
            <select id={id} className={inputCls} value={context.policy.variant} onChange={(e) => updatePolicy('variant', e.target.value)}>
              <option>Classic</option><option>Select</option><option>Elite</option>
            </select>
          )}
        </Field>
        <Field label="Base sum insured (₹)">{(id) => <input id={id} type="number" min={0} className={inputCls} value={context.policy.base_sum_insured} onChange={(e) => updatePolicy('base_sum_insured', Number(e.target.value))} />}</Field>
        <Field label="Room entitlement">{(id) => <input id={id} className={inputCls} value={context.policy.room_category_entitled} onChange={(e) => updatePolicy('room_category_entitled', e.target.value)} />}</Field>
        <div className="col-span-2 flex items-center justify-between gap-3 rounded-md bg-sunken border border-line px-3 py-2.5">
          <div>
            <p id="renew-l" className="text-sm font-semibold m-0">Simulate renewal event</p>
            <p className="text-xs text-ink-3 m-0">Converts wellness points to wallet credit before adjudication.</p>
          </div>
          <button type="button" role="switch" aria-checked={!!context.renewal_event_simulation} aria-labelledby="renew-l"
            onClick={toggleRenewalSimulation}
            className={`relative w-10 h-6 rounded-full shrink-0 transition-colors ${context.renewal_event_simulation ? 'bg-brand' : 'bg-line-strong'}`}>
            <span className={`absolute top-1 left-1 w-4 h-4 bg-white rounded-full transition-transform ${context.renewal_event_simulation ? 'translate-x-4' : ''}`} />
          </button>
        </div>
      </Disclosure>

      <Disclosure title="Member and balances" icon={<User size={16} />} summary={context.member.name}>
        <Field label="Name">{(id) => <input id={id} className={inputCls} value={context.member.name} onChange={(e) => updateMember('name', e.target.value)} />}</Field>
        <Field label="Age">{(id) => <input id={id} type="number" min={0} className={inputCls} value={context.member.age} onChange={(e) => updateMember('age', Number(e.target.value))} />}</Field>
        <Field label="Wellness points">{(id) => <input id={id} type="number" min={0} className={inputCls} value={context.lifetime_state.live_healthy.current_points} onChange={(e) => updateLiveHealthy('current_points', Number(e.target.value))} />}</Field>
        <Field label="Cash Bag wallet (₹)">{(id) => <input id={id} type="number" min={0} className={inputCls} value={context.lifetime_state.cash_bag_plus.balance} onChange={(e) => updateCashBagPlus('balance', Number(e.target.value))} />}</Field>
        <Field label="Deductible used this year (₹)">{(id) => <input id={id} type="number" min={0} className={inputCls} value={context.benefit_balance.deductible_consumed_ytd ?? 0} onChange={(e) => updateBenefitBalance('deductible_consumed_ytd', Number(e.target.value))} />}</Field>
      </Disclosure>

      <Disclosure title="Endorsements" icon={<History size={16} />} summary={`${context.endorsements.length} on file`}>
        <div className="col-span-2 space-y-2">
          {context.endorsements.length === 0 && <p className="text-sm text-ink-3 m-0">No endorsements on this policy.</p>}
          {context.endorsements.map((end) => (
            <div key={end.endorsement_id} className="flex justify-between gap-2 p-2.5 rounded-md bg-sunken border border-line">
              <div className="min-w-0">
                <p className="text-sm font-semibold m-0">{end.endorsement_type}</p>
                <p className="text-xs text-ink-3 m-0">Effective {formatDate(end.effective_date)}</p>
                <pre className="text-[11px] font-mono text-ink-2 mt-1 mb-0 whitespace-pre-wrap break-all">{JSON.stringify(end.details)}</pre>
              </div>
              <button type="button" aria-label={`Remove endorsement ${end.endorsement_id}`} onClick={() => removeEndorsement(end.endorsement_id)}
                className="self-start p-1.5 rounded text-fail hover:bg-fail-tint"><Trash2 aria-hidden size={15} /></button>
            </div>
          ))}
        </div>
        <Field label="Add endorsement">
          {(id) => (
            <select id={id} className={inputCls} value={endType} onChange={(e) => setEndType(e.target.value)}>
              <option value="MemberAddition">Member addition</option>
              <option value="SIEnhancement">SI enhancement</option>
              <option value="IndividualToFloater">Individual to floater</option>
              <option value="FloaterSplit">Floater split</option>
            </select>
          )}
        </Field>
        <div className="flex items-end">
          <button type="button" onClick={() => setEndError(addEndorsement() ? null : 'Details are not valid JSON. Fix them, then add again.')}
            className="w-full h-[34px] inline-flex items-center justify-center gap-1.5 rounded-md border border-brand text-brand text-sm font-semibold hover:bg-brand-tint">
            <Plus aria-hidden size={14} /> Add
          </button>
        </div>
        <Field label="Details (JSON)" wide>
          {(id) => <textarea id={id} rows={3} spellCheck={false} className={inputCls + ' font-mono text-xs'} value={endVal} onChange={(e) => { setEndVal(e.target.value); setEndError(null); }} />}
        </Field>
        {endError && <p role="alert" className="col-span-2 text-xs text-fail m-0">{endError}</p>}
      </Disclosure>

      <Disclosure title="Bill" icon={<Receipt size={16} />} summary={li ? `₹${li.claimed_amount.toLocaleString('en-IN')}` : undefined} defaultOpen>
        {li ? (
          <>
            <Field label="Treatment or diagnosis" wide>{(id) => <input id={id} className={inputCls} value={li.description} onChange={(e) => updateLineItem(0, 'description', e.target.value)} />}</Field>
            <Field label="Claimed amount (₹)">{(id) => <input id={id} type="number" min={0} className={inputCls} value={li.claimed_amount} onChange={(e) => updateLineItem(0, 'claimed_amount', Number(e.target.value))} />}</Field>
            <Field label="Actual room rent (₹/day)">{(id) => <input id={id} type="number" min={0} className={inputCls} value={li.actual_room_rent ?? ''} onChange={(e) => updateLineItem(0, 'actual_room_rent', Number(e.target.value))} />}</Field>
            <Field label="Room charges">{(id) => <input id={id} type="number" min={0} className={inputCls} value={li.room_charges || 0} onChange={(e) => updateLineItem(0, 'room_charges', Number(e.target.value))} />}</Field>
            <Field label="Nursing charges">{(id) => <input id={id} type="number" min={0} className={inputCls} value={li.nursing_charges || 0} onChange={(e) => updateLineItem(0, 'nursing_charges', Number(e.target.value))} />}</Field>
            <Field label="Practitioner fees">{(id) => <input id={id} type="number" min={0} className={inputCls} value={li.medical_practitioner_fees || 0} onChange={(e) => updateLineItem(0, 'medical_practitioner_fees', Number(e.target.value))} />}</Field>
            <Field label="OT charges">{(id) => <input id={id} type="number" min={0} className={inputCls} value={li.ot_charges || 0} onChange={(e) => updateLineItem(0, 'ot_charges', Number(e.target.value))} />}</Field>
            <Field label="Discharge summary" wide hint="Read by the clinical exclusion screen.">
              {(id) => <textarea id={id} rows={3} className={inputCls + ' resize-y'} value={li.discharge_summary || ''} onChange={(e) => updateLineItem(0, 'discharge_summary', e.target.value)} />}
            </Field>
            {context.line_items.length > 1 && (
              <p className="col-span-2 text-xs text-ink-3 m-0">This claim has {context.line_items.length} line items. Only the first is editable here; all are adjudicated.</p>
            )}
          </>
        ) : <p className="col-span-2 text-sm text-ink-3 m-0">This claim has no line items.</p>}
      </Disclosure>
    </div>
  );
}
