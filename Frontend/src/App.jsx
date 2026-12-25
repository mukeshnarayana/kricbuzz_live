import { useCallback, useEffect, useState } from 'react';
import { LogIn, LogOut, MessageSquare, Radio, Sparkles, Target, WifiOff } from 'lucide-react';
import {
  clearAuthSession,
  getBalls,
  getChatMessages,
  getLeaderboard,
  getMatches,
  getStoredUser,
  simulateBall,
} from './api/client';
import { useMatchWS } from './hooks/useMatchWS';
import Scoreboard from './components/Scoreboard';
import WicketAlertButton from './components/WicketAlertButton';
import BallFeed from './components/BallFeed';
import Predictions from './components/Predictions';
import Chat from './components/Chat';
import AskMatch from './components/AskMatch';
import AuthModal from './components/AuthModal';

const MATCH_ID = 'demo';
const CACHE_KEY = 'krikbuzz_offline_cache_v1';

const TABS = [
  { id: 'feed', label: 'Live Feed', icon: Radio },
  { id: 'predict', label: 'Predict', icon: Target },
  { id: 'chat', label: 'Chat', icon: MessageSquare },
  { id: 'ask', label: 'Ask AI', icon: Sparkles },
];

const readOfflineCache = () => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
};

export default function App() {
  const initialCache = readOfflineCache();

  const [activeTab, setActiveTab] = useState('feed');
  const [user, setUser] = useState(() => getStoredUser());
  const [authOpen, setAuthOpen] = useState(false);

  const [match, setMatch] = useState(initialCache?.match || null);
  const [balls, setBalls] = useState(initialCache?.balls || []);
  const [isOfflineCached, setIsOfflineCached] = useState(
    () => typeof navigator !== 'undefined' && !navigator.onLine && Boolean(initialCache?.match)
  );
  const [feedLoading, setFeedLoading] = useState(!initialCache?.match);
  const [feedError, setFeedError] = useState('');

  const [leaderboard, setLeaderboard] = useState([]);
  const [leaderboardLoading, setLeaderboardLoading] = useState(true);
  const [leaderboardError, setLeaderboardError] = useState('');

  const [messages, setMessages] = useState([]);
  const [chatLoading, setChatLoading] = useState(true);
  const [chatError, setChatError] = useState('');

  const [inningsSummary, setInningsSummary] = useState(null);
  const [simulating, setSimulating] = useState(false);

  useEffect(() => {
    if (!match) return;
    try {
      localStorage.setItem(
        CACHE_KEY,
        JSON.stringify({ match, balls: balls.slice(0, 60), updatedAt: Date.now() })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [match, balls]);

  const refreshLeaderboard = useCallback(async () => {
    try {
      setLeaderboardError('');
      const res = await getLeaderboard(MATCH_ID);
      setLeaderboard(res.leaderboard || []);
    } catch (err) {
      setLeaderboardError(err.message);
    } finally {
      setLeaderboardLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    const loadInitial = async () => {
      try {
        const [matchesRes, ballsRes, chatRes] = await Promise.all([
          getMatches(),
          getBalls(MATCH_ID),
          getChatMessages(MATCH_ID),
        ]);
        if (!active) return;

        const demo = (matchesRes.matches || []).find((m) => m.matchId === MATCH_ID) || null;
        if (demo) setMatch(demo);

        const sortedDesc = [...(ballsRes.balls || [])].sort((a, b) => b.seq - a.seq);
        setBalls(sortedDesc);
        setMessages(chatRes.messages || []);
        setIsOfflineCached(false);
        setFeedError('');
      } catch (err) {
        if (!active) return;
        if (!navigator.onLine || initialCache?.match) {
          setIsOfflineCached(true);
        } else {
          setFeedError(err.message);
        }
      } finally {
        if (active) {
          setFeedLoading(false);
          setChatLoading(false);
        }
      }
    };

    loadInitial();
    refreshLeaderboard();

    return () => {
      active = false;
    };
  }, [refreshLeaderboard]);

  const handleBall = useCallback((ball) => {
    setIsOfflineCached(false);
    setBalls((prev) => {
      if (prev.some((b) => b.seq === ball.seq)) return prev;
      return [ball, ...prev].sort((a, b) => b.seq - a.seq);
    });
    if (ball.scoreSnapshot) {
      setMatch((prev) => ({
        ...(prev || { matchId: MATCH_ID, title: 'IND vs AUS - Live Demo', teamA: 'IND', teamB: 'AUS' }),
        innings: ball.innings,
        runs: ball.scoreSnapshot.runs,
        wickets: ball.scoreSnapshot.wickets,
        overs: ball.scoreSnapshot.overs,
        runRate: ball.scoreSnapshot.runRate,
        lastSeq: ball.seq,
      }));
    }
  }, []);

  const handleCommentary = useCallback(({ seq, commentary }) => {
    setBalls((prev) => prev.map((b) => (b.seq === seq ? { ...b, commentary } : b)));
  }, []);

  const handleChat = useCallback((msg) => {
    setMessages((prev) => {
      if (prev.some((m) => (m.id || m._id) === (msg.id || msg._id))) return prev;
      return [...prev, msg];
    });
  }, []);

  const latestSeq = balls.length > 0 ? balls[0].seq : match?.lastSeq || 0;

  const { wsStatus } = useMatchWS({
    matchId: MATCH_ID,
    initialLastSeq: latestSeq,
    onBall: handleBall,
    onCommentary: handleCommentary,
    onChat: handleChat,
    onLeaderboard: refreshLeaderboard,
    onInningsSummary: setInningsSummary,
  });

  const handleSimulate = async () => {
    setSimulating(true);
    try {
      await simulateBall(MATCH_ID);
    } catch (err) {
      setFeedError(err.message);
    } finally {
      setSimulating(false);
    }
  };

  const handleTabKeyDown = (e, idx) => {
    if (e.key === 'ArrowRight') {
      e.preventDefault();
      setActiveTab(TABS[(idx + 1) % TABS.length].id);
    } else if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setActiveTab(TABS[(idx - 1 + TABS.length) % TABS.length].id);
    }
  };

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 text-slate-900">
      <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
        {isOfflineCached && (
          <div
            role="status"
            className="flex items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-800"
          >
            <WifiOff className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Offline — showing cached score</span>
          </div>
        )}

        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-orange-600 text-xs font-extrabold text-white shadow-xs">
              KL
            </span>
            <span className="text-base font-bold tracking-tight text-slate-900">Krikbuzz Live</span>
          </div>

          {/* Center Tabs */}
          <nav aria-label="Match sections" className="order-3 w-full md:order-2 md:w-auto">
            <div
              role="tablist"
              aria-label="Match Centre Tabs"
              className="grid grid-cols-4 gap-1 rounded-xl bg-slate-100 p-1 md:flex md:items-center"
            >
              {TABS.map((tab, idx) => {
                const Icon = tab.icon;
                const selected = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    id={`tab-${tab.id}`}
                    aria-selected={selected}
                    aria-controls={`panel-${tab.id}`}
                    tabIndex={selected ? 0 : -1}
                    onClick={() => setActiveTab(tab.id)}
                    onKeyDown={(e) => handleTabKeyDown(e, idx)}
                    className={`flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                      selected
                        ? 'bg-orange-600 text-white shadow-xs'
                        : 'text-slate-600 hover:bg-white hover:text-slate-900'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">{tab.label}</span>
                  </button>
                );
              })}
            </div>
          </nav>

          {/* Right Controls */}
          <div className="order-2 flex items-center gap-2 md:order-3">
            <WicketAlertButton />
            {user ? (
              <button
                type="button"
                onClick={() => {
                  clearAuthSession();
                  setUser(null);
                }}
                aria-label="Log out"
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
              >
                <LogOut className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
                <span>{user.name?.split(' ')[0]}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl bg-orange-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-orange-500"
              >
                <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Log in</span>
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-6">
        <p className="mb-4 text-xs font-semibold uppercase tracking-widest text-slate-400">
          MATCH CENTRE / {match ? `${match.teamA} VS ${match.teamB}` : 'IND VS AUS'}
        </p>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <Scoreboard
              match={match}
              balls={balls}
              wsStatus={wsStatus}
              loading={feedLoading}
              user={user}
              simulating={simulating}
              onSimulate={handleSimulate}
            />
          </div>

          <div
            role="tabpanel"
            id={`panel-${activeTab}`}
            aria-labelledby={`tab-${activeTab}`}
            className="lg:col-span-7"
          >
            {activeTab === 'feed' && (
              <BallFeed
                balls={balls}
                loading={feedLoading}
                error={feedError}
                onDismissError={() => setFeedError('')}
                inningsSummary={inningsSummary}
                onDismissSummary={() => setInningsSummary(null)}
              />
            )}

            {activeTab === 'predict' && (
              <Predictions
                matchId={MATCH_ID}
                match={match}
                user={user}
                onRequireAuth={() => setAuthOpen(true)}
                leaderboard={leaderboard}
                leaderboardLoading={leaderboardLoading}
                leaderboardError={leaderboardError}
                onRefreshLeaderboard={refreshLeaderboard}
              />
            )}

            {activeTab === 'chat' && (
              <Chat
                matchId={MATCH_ID}
                messages={messages}
                loading={chatLoading}
                error={chatError}
                user={user}
                onRequireAuth={() => setAuthOpen(true)}
              />
            )}

            {activeTab === 'ask' && <AskMatch matchId={MATCH_ID} />}
          </div>
        </div>
      </main>

      <footer className="border-t border-slate-200 bg-white/60">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-4 text-xs text-slate-500">
          <span className="font-semibold tracking-widest uppercase">KRIKBUZZ LIVE</span>
          <span>{match ? `${match.teamA} vs ${match.teamB}` : 'IND vs AUS'} / Live demo</span>
        </div>
      </footer>

      <AuthModal
        isOpen={authOpen}
        onClose={() => setAuthOpen(false)}
        onAuthenticated={(loggedInUser) => setUser(loggedInUser)}
      />
    </div>
  );
}
