import { useState } from 'react';
import { Loader2, Search } from 'lucide-react';
import { useRunNaturalLanguageQueryMutation } from '../../store/api.ts';
import { useAppDispatch, useAppSelector } from '../../store/hooks.ts';
import { applyNLQueryResult } from '../../store/uiSlice.ts';

const EXAMPLE_QUESTIONS = [
  'Programs using ACCOUNT.BALANCE',
  'Payment Hub tables',
  'Applications using CUSTOMER.DATA',
  'Dependent business rules',
];

const QUESTION_QUERY_MAP: Record<string, string> = {
  'Programs using ACCOUNT.BALANCE': 'Which programs depend on ACCOUNT.BALANCE?',
  'Payment Hub tables': 'Show all tables connected to the payment application.',
  'Applications using CUSTOMER.DATA': 'Which applications use CUSTOMER.DATA?',
  'Dependent business rules': 'What business rules depend on this field?',
};

export function TopQueryBar() {
  const dispatch = useAppDispatch();
  const selectedNodeId = useAppSelector((s) => s.ui.selectedNodeId);
  const [question, setQuestion] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [runNLQuery, { isLoading }] = useRunNaturalLanguageQueryMutation();

  async function executeQuestion(qText: string) {
    const trimmed = qText.trim();
    if (!trimmed) return;
    setErrorMsg(null);
    try {
      const res = await runNLQuery({
        question: trimmed,
        contextNodeId: selectedNodeId ?? 'fld-acct-balance',
      }).unwrap();
      dispatch(applyNLQueryResult(res));
    } catch (err) {
      const msg =
        (err as { data?: { error?: string } })?.data?.error ??
        'Failed to execute natural-language query.';
      setErrorMsg(msg);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void executeQuestion(question);
  }

  return (
    <header className="border-b border-white/[0.08] bg-[#0E0E11] px-6 py-3">
      <form onSubmit={handleSubmit} className="flex flex-col gap-2">
        <div className="flex items-center gap-2.5">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-zinc-500" />
            <input
              type="text"
              value={question}
              onChange={(e) => setQuestion(e.target.value)}
              placeholder="Ask GraphLens in plain English (e.g. Which programs depend on ACCOUNT.BALANCE?)"
              className="w-full rounded-md border border-white/[0.1] bg-[#141418] py-2 pl-9 pr-4 text-[12.5px] text-zinc-100 placeholder-zinc-500 transition focus:border-white/25 focus:outline-none"
            />
          </div>
          <button
            type="submit"
            disabled={isLoading || !question.trim()}
            className="inline-flex shrink-0 items-center gap-1.5 rounded-md bg-zinc-100 px-4 py-2 text-[12.5px] font-medium text-zinc-950 transition hover:bg-white disabled:cursor-not-allowed disabled:opacity-45"
          >
            {isLoading ? (
              <>
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                Running
              </>
            ) : (
              'Run query'
            )}
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-4 text-[11.5px]">
          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-zinc-500">
            TRY
          </span>
          {EXAMPLE_QUESTIONS.map((label) => (
            <button
              key={label}
              type="button"
              disabled={isLoading}
              onClick={() => {
                const fullQ = QUESTION_QUERY_MAP[label] ?? label;
                setQuestion(fullQ);
                void executeQuestion(fullQ);
              }}
              className="text-zinc-400 transition hover:text-zinc-100 disabled:opacity-50"
            >
              {label}
            </button>
          ))}
        </div>

        {errorMsg && (
          <div className="rounded border border-[#E06C75]/35 bg-[#E06C75]/10 px-3 py-1.5 text-xs text-[#F29A9F]">
            {errorMsg}
          </div>
        )}
      </form>
    </header>
  );
}
