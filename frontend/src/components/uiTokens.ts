import {
  CircleCheck, CircleX, TriangleAlert, ClipboardCheck, CircleDashed, Clock, Minus, Loader,
} from 'lucide-react';
import type { Tone } from '../lib/decisionMeta';
import type { GateState } from '../lib/gates';

type IconType = typeof CircleCheck;

export const GATE_STATE_VIEW: Record<GateState, { tone: Tone; label: string; Icon: IconType; text: string }> = {
  pass: { tone: 'pass', label: 'Pass', Icon: CircleCheck, text: 'text-pass' },
  flag: { tone: 'flag', label: 'Flag', Icon: TriangleAlert, text: 'text-flag' },
  review: { tone: 'review', label: 'Review', Icon: ClipboardCheck, text: 'text-review' },
  fail: { tone: 'fail', label: 'Fail', Icon: CircleX, text: 'text-fail' },
  running: { tone: 'idle', label: 'Checking', Icon: Loader, text: 'text-brand' },
  queued: { tone: 'idle', label: 'Queued', Icon: Clock, text: 'text-ink-3' },
  'not-reached': { tone: 'idle', label: 'Not reached', Icon: Minus, text: 'text-ink-3' },
  'not-run': { tone: 'idle', label: 'Not run', Icon: CircleDashed, text: 'text-ink-3' },
};

export const inputCls =
  'w-full bg-panel border border-line-strong rounded-md px-2.5 py-1.5 text-sm text-ink num hover:border-ink-3 focus-visible:border-brand focus-visible:outline-2 focus-visible:outline-brand focus-visible:outline-offset-0';

