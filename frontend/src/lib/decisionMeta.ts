import type { ClaimDecision, ClaimDecisionStatus } from '../types/claims';
import type { Outcome } from './gates';

export type Tone = Outcome | 'partial' | 'idle';

export interface DecisionMeta {
  label: string;
  tone: Tone;
  isReview: boolean;
}

export const DECISION_META: Record<ClaimDecisionStatus, DecisionMeta> = {
  APPROVED: { label: 'Approved', tone: 'pass', isReview: false },
  PARTIALLY_APPROVED: { label: 'Approved in part', tone: 'partial', isReview: false },
  REJECTED: { label: 'Rejected', tone: 'fail', isReview: false },
  ASSISTED_REVIEW: { label: 'Assisted review', tone: 'review', isReview: true },
  MEDICAL_REVIEW: { label: 'Medical review', tone: 'review', isReview: true },
  PENDING_REVIEW: { label: 'Pending senior audit', tone: 'review', isReview: true },
};

export function metaFor(status: ClaimDecisionStatus): DecisionMeta {
  return DECISION_META[status] ?? { label: status, tone: 'idle', isReview: false };
}

/** A claim is in the manual-review queue if the engine says so or the status is a review status. */
export function needsManualReview(d: ClaimDecision): boolean {
  return d.manual_review_required || metaFor(d.claim_decision).isReview;
}

export const TONE_CLASS: Record<Tone, string> = {
  pass: 'bg-pass-tint text-pass border-pass/30',
  partial: 'bg-brand-tint text-brand-deep border-brand/30',
  flag: 'bg-flag-tint text-flag border-flag/30',
  review: 'bg-review-tint text-review border-review/30',
  fail: 'bg-fail-tint text-fail border-fail/30',
  idle: 'bg-idle-tint text-idle border-line-strong',
};
