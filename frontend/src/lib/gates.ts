/**
 * The seven adjudication gates, keyed on the `gate` field the engine writes
 * on every DecisionTrace. `final_adjudication` is the verdict step, not a gate.
 */
import type { DecisionTrace } from '../types/claims';

export interface GateDef {
  key: string;
  number: number;
  name: string;
  checks: string;
}

export const GATES: GateDef[] = [
  { key: 'policy_validation', number: 1, name: 'Policy', checks: 'Status, premium, claim date within term' },
  { key: 'member_validation', number: 2, name: 'Member', checks: 'Eligibility and date of addition' },
  { key: 'coverage_validation', number: 3, name: 'Coverage', checks: 'Variant, riders, benefit conditions' },
  { key: 'waiting_period_validation', number: 4, name: 'Waiting periods', checks: 'Initial, specified disease, PED, porting credit' },
  { key: 'exclusion_validation', number: 5, name: 'Exclusions', checks: 'Rule-based and clinical screen' },
  { key: 'financial_computation', number: 6, name: 'Financials', checks: 'Room rent, co-pay, deductible, sum insured' },
  { key: 'state_update', number: 7, name: 'Ledger update', checks: 'Balances and lifetime indicators' },
];

export type Outcome = 'pass' | 'flag' | 'review' | 'fail';

const FAIL = new Set(['FAILED', 'EXCLUSION_ACTIVE']);
const REVIEW = new Set(['ASSISTED_REVIEW', 'MEDICAL_REVIEW', 'PENDING_REVIEW']);
const FLAG = new Set(['DEDUCTION_APPLIED']);

export function outcomeOf(evaluation: string): Outcome {
  if (FAIL.has(evaluation)) return 'fail';
  if (REVIEW.has(evaluation)) return 'review';
  if (FLAG.has(evaluation)) return 'flag';
  return 'pass';
}

const SEVERITY: Record<Outcome, number> = { pass: 0, flag: 1, review: 2, fail: 3 };

export function worst(outcomes: Outcome[]): Outcome {
  return outcomes.reduce<Outcome>((a, b) => (SEVERITY[b] > SEVERITY[a] ? b : a), 'pass');
}

export const EVALUATION_LABEL: Record<string, string> = {
  PASSED: 'Passed',
  NOT_APPLICABLE: 'Not applicable',
  DEDUCTION_APPLIED: 'Deduction applied',
  FAILED: 'Failed',
  EXCLUSION_ACTIVE: 'Exclusion applies',
  ASSISTED_REVIEW: 'Assisted review',
  MEDICAL_REVIEW: 'Medical review',
  PENDING_REVIEW: 'Pending senior audit',
};

export type GateState = Outcome | 'running' | 'queued' | 'not-reached' | 'not-run';

export interface GateResult {
  def: GateDef;
  state: GateState;
  traces: DecisionTrace[];
}

export type RunPhase = 'idle' | 'running' | 'done' | 'error';

/**
 * Derive each gate's state from the traces seen so far.
 * - A gate's outcome is the worst outcome among its traces.
 * - While streaming, the gate that produced the latest trace shows as "running".
 * - After the run ends, gates with no traces are "not reached" (the engine
 *   short-circuited or never got there), never silently "passed".
 */
export function buildGateResults(traces: DecisionTrace[], phase: RunPhase): GateResult[] {
  const byGate = new Map<string, DecisionTrace[]>();
  for (const t of traces) {
    if (!t?.gate) continue;
    const list = byGate.get(t.gate) ?? [];
    list.push(t);
    byGate.set(t.gate, list);
  }
  // The engine does not run gates strictly in numeric order (waiting periods
  // and exclusions run before coverage), so "running" is the gate of the most
  // recent trace, not "the next number".
  const activeGate = traces.length > 0 ? traces[traces.length - 1]?.gate : undefined;

  return GATES.map((def) => {
    const gateTraces = byGate.get(def.key) ?? [];
    let state: GateState;
    if (phase === 'running' && gateTraces.length > 0 && def.key === activeGate) {
      state = 'running';
    } else if (gateTraces.length > 0) {
      state = worst(gateTraces.map((t) => outcomeOf(t.evaluation)));
    } else if (phase === 'idle') {
      state = 'not-run';
    } else if (phase === 'running') {
      state = 'queued';
    } else {
      state = 'not-reached';
    }
    return { def, state, traces: gateTraces };
  });
}

/**
 * The engine's final `decision.decision_trace` can omit early steps that were
 * streamed (member validation is missing in practice), and the stream can omit
 * a few the decision keeps. Show the union, de-duplicated, in run order.
 */
export function mergeTraces(live: DecisionTrace[], final: DecisionTrace[] | undefined): DecisionTrace[] {
  const key = (t: DecisionTrace) => `${t.gate}|${t.rule_id}|${t.step}|${t.reason}`;
  const seen = new Set<string>();
  const out: DecisionTrace[] = [];
  for (const t of [...live, ...(final ?? [])]) {
    if (!t?.rule_id) continue;
    const k = key(t);
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(t);
  }
  return out.sort((a, b) => (a.timestamp && b.timestamp ? (a.timestamp < b.timestamp ? -1 : a.timestamp > b.timestamp ? 1 : 0) : 0));
}
