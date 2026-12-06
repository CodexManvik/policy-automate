import { useState } from 'react';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { EVALUATION_LABEL, outcomeOf, type GateResult } from '../lib/gates';
import { StatusChip } from './ui';
import { GATE_STATE_VIEW } from './uiTokens';
import { formatPercent } from '../lib/format';

/** Compact seven-segment strip: always visible in the verdict header. */
export function GateStrip({ gates }: { gates: GateResult[] }) {
  return (
    <ol className="m-0 p-0 list-none grid grid-cols-7 gap-1.5" aria-label="Gate results">
      {gates.map(({ def, state, traces }) => {
        const v = GATE_STATE_VIEW[state];
        const Icon = v.Icon;
        return (
          <li key={def.key} className="min-w-0">
            <div className={`rounded-md border px-1.5 py-1.5 sm:px-2 h-full ${
              state === 'pass' ? 'border-pass/30 bg-pass-tint'
              : state === 'fail' ? 'border-fail/40 bg-fail-tint'
              : state === 'flag' ? 'border-flag/30 bg-flag-tint'
              : state === 'review' ? 'border-review/30 bg-review-tint'
              : state === 'running' ? 'border-brand bg-brand-tint'
              : 'border-line bg-sunken border-dashed'}`}>
              <div className={`flex items-center gap-1 text-xs font-semibold ${v.text}`}>
                <Icon aria-hidden size={13} className={state === 'running' ? 'spin' : ''} />
                <span className="num">{def.number}</span>
              </div>
              <p className="m-0 mt-0.5 text-[11px] leading-tight text-ink-2 truncate hidden sm:block">{def.name}</p>
              <span className="sr-only">Gate {def.number}, {def.name}: {v.label}, {traces.length} rules evaluated</span>
            </div>
          </li>
        );
      })}
    </ol>
  );
}

/** Detailed gate list with per-rule results. */
export function GateList({ gates, autoOpenProblems }: { gates: GateResult[]; autoOpenProblems: boolean }) {
  return (
    <ol className="m-0 p-0 list-none border border-line rounded-lg bg-panel divide-y divide-line">
      {gates.map((g) => <GateRow key={g.def.key} gate={g} defaultOpen={autoOpenProblems && ['fail', 'review', 'flag'].includes(g.state)} />)}
    </ol>
  );
}

function GateRow({ gate, defaultOpen }: { gate: GateResult; defaultOpen: boolean }) {
  const [open, setOpen] = useState(defaultOpen);
  const [showAll, setShowAll] = useState(false);
  const { def, state, traces } = gate;
  const v = GATE_STATE_VIEW[state];
  const notable = traces.filter((t) => outcomeOf(t.evaluation) !== 'pass' && t.evaluation !== 'NOT_APPLICABLE');
  const shown = showAll ? traces : notable;
  const na = traces.filter((t) => t.evaluation === 'NOT_APPLICABLE').length;
  const passed = traces.length - notable.length - na;
  const hasDetail = traces.length > 0;
  const panelId = `gate-${def.key}`;

  return (
    <li>
      <h3 className="m-0">
        <button type="button" disabled={!hasDetail} aria-expanded={hasDetail ? open : undefined} aria-controls={panelId}
          onClick={() => setOpen(!open)}
          className="w-full grid grid-cols-[28px_1fr_auto_16px] sm:grid-cols-[28px_minmax(0,220px)_1fr_auto_16px] items-center gap-x-3 px-4 py-3 text-left hover:bg-sunken disabled:hover:bg-transparent disabled:cursor-default">
          <span className={`num font-display text-sm font-semibold ${v.text}`}>{def.number}</span>
          <span className="font-display font-medium text-[15px]">{def.name}</span>
          <span className="hidden sm:block text-xs text-ink-3 truncate">
            {hasDetail ? `${traces.length} ${traces.length === 1 ? 'rule' : 'rules'}: ${passed} passed${na ? `, ${na} not applicable` : ''}${notable.length ? `, ${notable.length} need attention` : ''}` : def.checks}
          </span>
          <StatusChip tone={v.tone} icon={v.Icon}>{v.label}</StatusChip>
          {hasDetail ? (open ? <ChevronDown aria-hidden size={16} className="text-ink-3" /> : <ChevronRight aria-hidden size={16} className="text-ink-3" />) : <span />}
        </button>
      </h3>
      {open && hasDetail && (
        <div id={panelId} className="px-4 pb-4 pl-[56px]">
          {shown.length === 0 && <p className="text-sm text-ink-3 m-0 mb-2">All {traces.length} rules in this gate passed or did not apply.</p>}
          <ul className="m-0 p-0 list-none space-y-2">
            {shown.map((t, i) => {
              const o = outcomeOf(t.evaluation);
              return (
                <li key={`${t.step}-${i}`} className="text-sm">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                    <StatusChip tone={o}>{EVALUATION_LABEL[t.evaluation] ?? t.evaluation}</StatusChip>
                    <span className="font-medium">{t.rule_name}</span>
                    <span className="font-mono text-[11px] text-ink-3">{t.rule_id}</span>
                  </div>
                  <p className="m-0 mt-0.5 text-ink-2 max-w-[68ch]">{t.reason}</p>
                  <p className="m-0 text-xs text-ink-3 num">
                    Confidence {formatPercent(t.confidence)}{t.source_section ? ` · Policy section ${t.source_section}` : ''}
                  </p>
                </li>
              );
            })}
          </ul>
          {traces.length > notable.length && (
            <button type="button" onClick={() => setShowAll(!showAll)} className="mt-3 text-xs font-semibold text-brand hover:underline underline-offset-2">
              {showAll ? 'Show only rules that need attention' : `Show all ${traces.length} rules`}
            </button>
          )}
        </div>
      )}
    </li>
  );
}
