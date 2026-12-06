import { useCallback, useEffect, useRef, useState } from 'react';
import { getClaimSummary } from '../services/adjudicationApi';
import type { ClaimDecision } from '../types/claims';

export interface AiSummaryState {
  text: string | null;
  loading: boolean;
  error: string | null;
  retry: () => void;
}

/** Fetches the LLM narrative for a decision. Stale responses are discarded. */
export function useAiSummary(decision: ClaimDecision | null): AiSummaryState {
  const [text, setText] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const token = useRef(0);

  useEffect(() => {
    const mine = ++token.current;
    if (!decision) {
      // Defer so the reset is not a synchronous setState inside the effect body.
      const tid = setTimeout(() => { if (token.current === mine) { setText(null); setError(null); setLoading(false); } }, 0);
      return () => clearTimeout(tid);
    }
    const tid = setTimeout(() => { setLoading(true); setError(null); setText(null); }, 0);
    getClaimSummary(decision)
      .then((r) => { if (token.current === mine) setText(r.summary); })
      .catch((e: unknown) => { if (token.current === mine) setError(e instanceof Error ? e.message : 'Summary request failed.'); })
      .finally(() => { if (token.current === mine) setLoading(false); });
    return () => clearTimeout(tid);
  }, [decision, attempt]);

  const retry = useCallback(() => setAttempt((n) => n + 1), []);
  return { text, loading, error, retry };
}
