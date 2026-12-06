import { useId, useState, type ReactNode } from 'react';
import {
  CircleCheck, CircleX, TriangleAlert, ClipboardCheck, CircleDashed, ChevronDown, ChevronRight, Scale,
} from 'lucide-react';
import { TONE_CLASS, type Tone } from '../lib/decisionMeta';

type IconType = typeof CircleCheck;

const TONE_ICON: Record<Tone, IconType> = {
  pass: CircleCheck, fail: CircleX, flag: TriangleAlert, review: ClipboardCheck, partial: Scale, idle: CircleDashed,
};

export function StatusChip({ tone, children, size = 'sm', icon }: { tone: Tone; children: ReactNode; size?: 'sm' | 'md'; icon?: IconType }) {
  const Icon = icon ?? TONE_ICON[tone];
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-md border font-semibold whitespace-nowrap ${TONE_CLASS[tone]} ${size === 'md' ? 'px-2.5 py-1 text-sm' : 'px-2 py-0.5 text-xs'}`}>
      <Icon aria-hidden size={size === 'md' ? 16 : 13} strokeWidth={2.25} />
      {children}
    </span>
  );
}

export function Field({ label, hint, children, wide }: { label: string; hint?: string; children: (id: string) => ReactNode; wide?: boolean }) {
  const id = useId();
  return (
    <div className={wide ? 'col-span-2' : ''}>
      <label htmlFor={id} className="block text-xs font-semibold text-ink-2 mb-1">{label}</label>
      {children(id)}
      {hint && <p className="text-xs text-ink-3 mt-1">{hint}</p>}
    </div>
  );
}

export function Disclosure({
  title, icon, summary, defaultOpen = false, children,
}: { title: string; icon?: ReactNode; summary?: string; defaultOpen?: boolean; children: ReactNode }) {
  const [open, setOpen] = useState(defaultOpen);
  const panelId = useId();
  return (
    <section className="border border-line rounded-lg bg-panel">
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen(!open)}
          className="w-full flex items-center gap-2.5 px-4 py-3 text-left rounded-lg hover:bg-sunken"
        >
          {icon && <span className="text-brand" aria-hidden>{icon}</span>}
          <span className="font-display font-medium text-[15px] flex-1">{title}</span>
          {summary && <span className="text-xs text-ink-3 truncate max-w-[40%]">{summary}</span>}
          {open ? <ChevronDown aria-hidden size={16} className="text-ink-3" /> : <ChevronRight aria-hidden size={16} className="text-ink-3" />}
        </button>
      </h3>
      {open && <div id={panelId} className="px-4 pb-4 pt-3 border-t border-line grid grid-cols-2 gap-3">{children}</div>}
    </section>
  );
}

export function Money({ value, className = '' }: { value: string; className?: string }) {
  return <span className={`num ${className}`}>{value}</span>;
}
