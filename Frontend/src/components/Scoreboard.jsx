import { Play } from 'lucide-react';

const STATUS_STYLES = {
  live: { dot: 'bg-rose-500 animate-pulse', label: 'Live' },
  connecting: { dot: 'bg-amber-500 animate-pulse', label: 'Connecting' },
  reconnecting: { dot: 'bg-amber-500 animate-pulse', label: 'Reconnecting' },
  offline: { dot: 'bg-slate-400', label: 'Offline' },
};

const getMiniBadge = (ball) => {
  if (ball.isWicket) return { text: 'W', cls: 'bg-rose-50 border-rose-200 text-rose-700' };
  if (ball.extraType === 'wide') return { text: 'WD', cls: 'bg-amber-50 border-amber-200 text-amber-700' };
  if (ball.extraType === 'noball') return { text: 'NB', cls: 'bg-amber-50 border-amber-200 text-amber-700' };
  if (ball.runs === 4 || ball.runs === 6) {
    return { text: String(ball.runs), cls: 'bg-orange-50 border-orange-200 text-orange-700' };
  }
  return { text: String(ball.runs), cls: 'bg-slate-50 border-slate-200 text-slate-800' };
};

export default function Scoreboard({
  match,
  balls = [],
  wsStatus,
  loading,
  user,
  simulating,
  onSimulate,
}) {
  const statusInfo = STATUS_STYLES[wsStatus] || STATUS_STYLES.connecting;
  const recentThree = [...balls].slice(0, 3).reverse();

  return (
    <aside className="space-y-5" aria-live="polite">
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-orange-500 to-orange-600 p-6 text-white shadow-lg shadow-orange-600/20 sm:p-7">
        {/* Subtle cricket pitch watermark */}
        <svg
          aria-hidden="true"
          viewBox="0 0 120 120"
          className="pointer-events-none absolute -right-4 top-1/2 h-40 w-40 -translate-y-1/2 text-white/20"
          fill="none"
        >
          <ellipse cx="60" cy="60" rx="52" ry="38" stroke="currentColor" strokeWidth="1.5" />
          <ellipse cx="60" cy="60" rx="34" ry="24" stroke="currentColor" strokeWidth="1.2" strokeDasharray="4 4" />
          <rect x="52" y="42" width="16" height="36" rx="2" stroke="currentColor" strokeWidth="1.5" />
          <circle cx="60" cy="50" r="2" fill="currentColor" />
          <circle cx="60" cy="70" r="2" fill="currentColor" />
        </svg>

        <div className="relative flex items-center justify-between gap-2">
          <span className="text-xs font-semibold uppercase tracking-widest text-orange-100">
            {match ? `LIVE DEMO • INNINGS ${match.innings}` : 'LIVE DEMO'}
          </span>
          <span
            className="inline-flex items-center gap-1.5 rounded-full bg-white px-3 py-1 text-xs font-semibold text-slate-800 shadow-sm"
            aria-label={`Connection status: ${statusInfo.label}`}
          >
            <span className={`h-2 w-2 rounded-full ${statusInfo.dot}`} aria-hidden="true" />
            {statusInfo.label}
          </span>
        </div>

        {loading && !match ? (
          <div className="mt-6 space-y-3">
            <div className="h-5 w-20 animate-pulse rounded bg-white/20" />
            <div className="h-14 w-44 animate-pulse rounded bg-white/20" />
          </div>
        ) : match ? (
          <>
            <div className="relative mt-6">
              <p className="text-base font-bold tracking-wide text-orange-50">{match.teamA}</p>
              <p className="mt-1 text-6xl font-extrabold tracking-tight tabular-nums text-white sm:text-7xl">
                {match.runs}/{match.wickets}
              </p>
            </div>

            <div className="relative mt-7 flex items-end justify-between border-t border-white/20 pt-4">
              <div>
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-orange-100">
                  OVERS
                </span>
                <span className="text-lg font-bold tabular-nums text-white">
                  ({match.overs} ov)
                </span>
              </div>

              <div className="text-right">
                <span className="block text-[11px] font-semibold uppercase tracking-wider text-orange-100">
                  CRR
                </span>
                <span className="text-lg font-bold tabular-nums text-white">
                  {match.runRate}
                </span>
              </div>
            </div>

            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={onSimulate}
                disabled={simulating}
                className="relative mt-5 inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-white/15 px-3 py-2.5 text-xs font-semibold text-white ring-1 ring-white/30 transition hover:bg-white/25 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{simulating ? 'Bowling next ball...' : 'Bowl Next Ball (Admin)'}</span>
              </button>
            )}
          </>
        ) : (
          <p className="mt-5 text-sm text-orange-100">No live match data available.</p>
        )}
      </div>

      {/* Recent Deliveries Card */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <p className="text-xs font-semibold uppercase tracking-widest text-slate-500">
          Recent Deliveries
        </p>

        {recentThree.length === 0 ? (
          <p className="mt-3 text-xs text-slate-400">No deliveries bowled yet.</p>
        ) : (
          <div className="mt-3.5 grid grid-cols-3 gap-2.5">
            {recentThree.map((ball) => {
              const badge = getMiniBadge(ball);
              return (
                <div
                  key={ball.seq}
                  className={`rounded-xl border px-3 py-3.5 text-center ${badge.cls}`}
                >
                  <span className="block text-xl font-bold tabular-nums">{badge.text}</span>
                  <span className="mt-1 block text-xs text-slate-500 tabular-nums">
                    {ball.over}.{ball.ballInOver}
                  </span>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </aside>
  );
}
