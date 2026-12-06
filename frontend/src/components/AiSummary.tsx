import type { ReactNode } from 'react';
import { RefreshCw, TriangleAlert } from 'lucide-react';
import type { AiSummaryState } from '../hooks/useAiSummary';

function inline(text: string): ReactNode[] {
  return text.split(/(\*\*.*?\*\*)/g).map((part, i) =>
    part.startsWith('**') && part.endsWith('**') && part.length > 4
      ? <strong key={i} className="font-semibold text-ink">{part.slice(2, -2)}</strong> : part);
}

export function AiSummary({ state }: { state: AiSummaryState }) {
  const { text, loading, error, retry } = state;
  return (
    <section className="border border-line rounded-lg bg-panel p-4" aria-labelledby="ai-h" aria-busy={loading}>
      <h3 id="ai-h" className="font-display text-[15px] font-medium m-0">Explanation</h3>
      <p className="text-xs text-ink-3 m-0 mt-0.5">Written by the language model from the decision trace. Check it against the gate results and deductions.</p>
      <div className="mt-3 text-sm text-ink-2 max-w-[68ch]" aria-live="polite">
        {loading && (
          <div className="space-y-2" role="status">
            <span className="sr-only">Generating explanation</span>
            <div className="skeleton h-3 w-11/12" /><div className="skeleton h-3 w-10/12" /><div className="skeleton h-3 w-7/12" />
          </div>
        )}
        {error && !loading && (
          <div role="alert" className="flex items-start gap-2 text-fail">
            <TriangleAlert aria-hidden size={16} className="mt-0.5 shrink-0" />
            <div>
              <p className="m-0 font-medium">The explanation could not be generated.</p>
              <p className="m-0 text-xs">{error} The decision and trace above are unaffected.</p>
              <button type="button" onClick={retry} className="mt-1.5 inline-flex items-center gap-1.5 text-xs font-semibold text-brand hover:underline underline-offset-2">
                <RefreshCw aria-hidden size={12} /> Try again
              </button>
            </div>
          </div>
        )}
        {text && !loading && text.split('\n').map((raw, i) => {
          const line = raw.trim();
          if (!line) return null;
          if (/^#{2,3}\s/.test(line)) return <h4 key={i} className="font-display text-sm font-semibold text-ink mt-3 mb-1">{line.replace(/^#+\s*/, '')}</h4>;
          if (/^[-*]\s/.test(line)) return <p key={i} className="m-0 pl-4 relative before:content-['\2022'] before:absolute before:left-1">{inline(line.slice(2))}</p>;
          if (/^\d+\.\s/.test(line)) return <p key={i} className="m-0 pl-5 -indent-0">{inline(line)}</p>;
          return <p key={i} className="m-0 mb-1.5">{inline(line)}</p>;
        })}
      </div>
    </section>
  );
}
