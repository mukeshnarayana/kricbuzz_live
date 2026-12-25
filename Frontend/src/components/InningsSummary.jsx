import { Sparkles, X } from 'lucide-react';

export default function InningsSummary({ summary, onDismiss }) {
  if (!summary) return null;

  return (
    <section
      aria-label="AI Innings Summary"
      className="mb-4 rounded-2xl border border-orange-200 bg-gradient-to-br from-orange-50 to-white p-4 shadow-sm"
    >
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-orange-600" aria-hidden="true" />
          <h3 className="text-sm font-bold text-slate-900">
            Innings {summary.innings} Summary • {summary.score}
          </h3>
        </div>
        {onDismiss && (
          <button
            type="button"
            onClick={onDismiss}
            aria-label="Dismiss innings summary"
            className="rounded-lg p-1 text-slate-400 hover:bg-orange-100 hover:text-slate-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        )}
      </div>

      <ul className="mt-3 space-y-2">
        {(summary.highlights || []).map((item, idx) => (
          <li key={idx} className="flex items-start gap-2 text-xs leading-relaxed text-slate-700 sm:text-sm">
            <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-orange-500" aria-hidden="true" />
            <span>{item}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
