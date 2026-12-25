import { Trophy } from 'lucide-react';

export default function Leaderboard({ leaderboard, loading, error }) {
  return (
    <section aria-label="Live Leaderboard" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
      <div className="flex items-center gap-2">
        <Trophy className="h-4 w-4 text-orange-500" aria-hidden="true" />
        <h3 className="text-sm font-bold text-slate-900">Live Leaderboard</h3>
      </div>

      {error && <p className="mt-2 text-xs text-rose-600">{error}</p>}

      {loading && leaderboard.length === 0 ? (
        <div className="mt-3 space-y-2">
          {[1, 2, 3].map((n) => (
            <div key={n} className="h-9 animate-pulse rounded-lg bg-slate-100" />
          ))}
        </div>
      ) : leaderboard.length === 0 ? (
        <p className="mt-3 text-xs text-slate-500">
          No scored predictions yet. Predict an upcoming over and earn 10 pts for an exact match!
        </p>
      ) : (
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3 font-medium">Rank</th>
                <th className="py-2 pr-3 font-medium">Fan</th>
                <th className="py-2 pr-3 text-right font-medium">Picks</th>
                <th className="py-2 text-right font-medium">Points</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {leaderboard.map((row) => (
                <tr key={row.userId || row.rank} className="text-slate-700">
                  <td className="py-2 pr-3 font-bold tabular-nums text-orange-600">#{row.rank}</td>
                  <td className="py-2 pr-3 font-medium text-slate-900">{row.userName}</td>
                  <td className="py-2 pr-3 text-right tabular-nums text-slate-500">{row.predictionsCount}</td>
                  <td className="py-2 text-right font-bold tabular-nums text-orange-600">{row.points}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
