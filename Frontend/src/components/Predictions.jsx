import { useEffect, useState } from 'react';
import { Target } from 'lucide-react';
import { submitPrediction } from '../api/client';
import Leaderboard from './Leaderboard';

const BUCKETS = [
  { value: '0-5', label: '0–5 Runs', hint: 'Tight over' },
  { value: '6-10', label: '6–10 Runs', hint: 'Steady scoring' },
  { value: '11+', label: '11+ Runs', hint: 'Big over!' },
];

export default function Predictions({
  matchId,
  match,
  user,
  onRequireAuth,
  leaderboard,
  leaderboardLoading,
  leaderboardError,
  onRefreshLeaderboard,
}) {
  const completedOvers = match ? parseInt(String(match.overs || '0').split('.')[0], 10) || 0 : 0;
  const minFutureOver = completedOvers + 2;

  const [over, setOver] = useState(minFutureOver);
  const [bucket, setBucket] = useState('6-10');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  useEffect(() => {
    setOver((prev) => (prev < minFutureOver ? minFutureOver : prev));
  }, [minFutureOver]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!user) {
      onRequireAuth();
      return;
    }

    setError('');
    setSuccess('');
    setSubmitting(true);
    try {
      await submitPrediction(matchId, {
        innings: match?.innings || 1,
        over: Number(over),
        bucket,
      });
      setSuccess(`Locked in ${bucket} runs for Innings ${match?.innings || 1}, Over ${over}!`);
      onRefreshLeaderboard?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <section aria-label="Predict Next Over" className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-orange-600" aria-hidden="true" />
          <h2 className="text-sm font-bold text-slate-900">Predict an Upcoming Over</h2>
        </div>
        <p className="mt-1 text-xs text-slate-500">
          10 pts for exact bucket, 3 pts for adjacent bucket. One pick per over.
        </p>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label htmlFor="predict-over" className="block text-xs font-medium text-slate-700">
              Target Over (Innings {match?.innings || 1})
            </label>
            <input
              id="predict-over"
              type="number"
              min={minFutureOver}
              max={20}
              value={over}
              onChange={(e) => setOver(Number(e.target.value))}
              className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-3 py-2 text-sm text-slate-900"
            />
          </div>

          <fieldset>
            <legend className="text-xs font-medium text-slate-700">Runs Bucket</legend>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {BUCKETS.map((b) => {
                const active = bucket === b.value;
                return (
                  <button
                    key={b.value}
                    type="button"
                    onClick={() => setBucket(b.value)}
                    aria-pressed={active}
                    className={`rounded-xl border p-2.5 text-center transition ${
                      active
                        ? 'border-orange-500 bg-orange-50 text-orange-700'
                        : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300'
                    }`}
                  >
                    <span className="block text-xs font-bold sm:text-sm">{b.label}</span>
                    <span className="mt-0.5 block text-[10px] text-slate-500">{b.hint}</span>
                  </button>
                );
              })}
            </div>
          </fieldset>

          {error && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700">
              {error}
            </div>
          )}
          {success && (
            <div role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs text-emerald-700">
              {success}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="w-full rounded-xl bg-orange-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-orange-500 disabled:opacity-50"
          >
            {user ? (submitting ? 'Submitting...' : 'Submit Prediction') : 'Log in to Predict'}
          </button>
        </form>
      </section>

      <Leaderboard leaderboard={leaderboard} loading={leaderboardLoading} error={leaderboardError} />
    </div>
  );
}
