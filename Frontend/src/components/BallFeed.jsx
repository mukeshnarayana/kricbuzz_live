import InningsSummary from './InningsSummary';

const getBallStyle = (ball) => {
  if (ball.isWicket) {
    return {
      text: 'W',
      card: 'border-rose-200 bg-rose-50/70',
      badge: 'bg-rose-600 text-white',
      over: 'text-rose-700',
    };
  }
  if (ball.extraType === 'wide') {
    return {
      text: 'WD',
      card: 'border-amber-200 bg-amber-50/60',
      badge: 'bg-amber-500 text-white',
      over: 'text-amber-700',
    };
  }
  if (ball.extraType === 'noball') {
    return {
      text: 'NB',
      card: 'border-amber-200 bg-amber-50/60',
      badge: 'bg-amber-500 text-white',
      over: 'text-amber-700',
    };
  }
  if (ball.runs === 4 || ball.runs === 6) {
    return {
      text: String(ball.runs),
      card: 'border-orange-200 bg-orange-50/70',
      badge: 'bg-orange-200/80 text-orange-800',
      over: 'text-orange-700',
    };
  }
  return {
    text: String(ball.runs),
    card: 'border-slate-200 bg-white',
    badge: 'bg-slate-100 text-slate-800',
    over: 'text-orange-600',
  };
};

export default function BallFeed({ balls, loading, error, onDismissError, inningsSummary, onDismissSummary }) {
  return (
    <div className="space-y-3" aria-live="polite">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-slate-900">Live commentary</h1>
          <p className="text-xs text-slate-500 sm:text-sm">Ball-by-ball updates</p>
        </div>
        <span className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs font-medium text-slate-600">
          Latest first
        </span>
      </div>

      <InningsSummary summary={inningsSummary} onDismiss={onDismissSummary} />

      {error && (
        <div
          role="alert"
          className="flex items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700"
        >
          <span>{error}</span>
          <button type="button" onClick={onDismissError} className="font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {loading && balls.length === 0 ? (
        <div className="space-y-2.5">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-20 animate-pulse rounded-2xl border border-slate-200 bg-white" />
          ))}
        </div>
      ) : balls.length === 0 ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-8 text-center">
          <p className="text-sm font-medium text-slate-700">Waiting for the first delivery...</p>
          <p className="mt-1 text-xs text-slate-500">Live ball-by-ball commentary will appear here automatically.</p>
        </div>
      ) : (
        <ul className="space-y-2.5">
          {balls.map((ball) => {
            const style = getBallStyle(ball);
            return (
              <li
                key={ball.seq}
                className={`rounded-2xl border p-4 shadow-xs transition ${style.card}`}
              >
                <div className="flex items-start gap-3.5">
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-sm font-bold ${style.badge}`}
                  >
                    {style.text}
                  </span>

                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center justify-between gap-1 text-xs">
                      <span className="font-semibold text-slate-900">
                        <span className={style.over}>{ball.over}.{ball.ballInOver}</span>
                        {' • '}
                        {ball.bowler} to {ball.batsman}
                      </span>
                      {ball.scoreSnapshot && (
                        <span className="tabular-nums font-medium text-slate-500">
                          {ball.scoreSnapshot.runs}/{ball.scoreSnapshot.wickets} ({ball.scoreSnapshot.overs})
                        </span>
                      )}
                    </div>

                    {ball.commentary ? (
                      <p className="mt-1.5 text-sm leading-relaxed text-slate-700">{ball.commentary}</p>
                    ) : (
                      <p className="mt-1.5 inline-block animate-pulse text-xs italic text-slate-400">
                        Generating commentary...
                      </p>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
