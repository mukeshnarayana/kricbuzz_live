import { useEffect, useRef, useState } from 'react';
import { notifyWicket } from '../utils/notifications';

const WS_URL = (import.meta.env.VITE_WS_URL || 'wss://kricbuzz-live.onrender.com').replace(/\/$/, '');

export const useMatchWS = ({
  matchId = 'demo',
  initialLastSeq = 0,
  onBall,
  onCommentary,
  onChat,
  onLeaderboard,
  onInningsSummary,
}) => {
  const [wsStatus, setWsStatus] = useState(() =>
    typeof navigator !== 'undefined' && !navigator.onLine ? 'offline' : 'connecting'
  );

  const lastSeqRef = useRef(initialLastSeq);
  const isReplayingRef = useRef(false);
  const handlersRef = useRef({ onBall, onCommentary, onChat, onLeaderboard, onInningsSummary });

  useEffect(() => {
    handlersRef.current = { onBall, onCommentary, onChat, onLeaderboard, onInningsSummary };
  }, [onBall, onCommentary, onChat, onLeaderboard, onInningsSummary]);

  useEffect(() => {
    if (initialLastSeq > lastSeqRef.current) {
      lastSeqRef.current = initialLastSeq;
    }
  }, [initialLastSeq]);

  useEffect(() => {
    let ws = null;
    let reconnectTimer = null;
    let replayTimer = null;
    let retryDelay = 1000;
    let unmounted = false;

    const connect = () => {
      if (unmounted) return;
      if (typeof navigator !== 'undefined' && !navigator.onLine) {
        setWsStatus('offline');
        return;
      }

      setWsStatus((prev) => (prev === 'live' ? 'reconnecting' : 'connecting'));

      const since = lastSeqRef.current;
      isReplayingRef.current = since > 0;
      ws = new WebSocket(`${WS_URL}/ws?matchId=${encodeURIComponent(matchId)}&since=${since}`);

      ws.onopen = () => {
        if (unmounted) return;
        setWsStatus('live');
        retryDelay = 1000;
        // Consider any messages arriving in the initial 800ms window as replay
        clearTimeout(replayTimer);
        replayTimer = setTimeout(() => {
          isReplayingRef.current = false;
        }, 800);
      };

      ws.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          if (data.type === 'ball') {
            const isNew = data.seq > lastSeqRef.current;
            if (isNew && data.isWicket === true && !isReplayingRef.current) {
              notifyWicket(data);
            }
            if (isNew) {
              lastSeqRef.current = data.seq;
            }
            handlersRef.current.onBall?.(data);
          } else if (data.type === 'commentary') {
            handlersRef.current.onCommentary?.(data);
          } else if (data.type === 'chat') {
            handlersRef.current.onChat?.(data);
          } else if (data.type === 'leaderboard') {
            handlersRef.current.onLeaderboard?.(data);
          } else if (data.type === 'innings_summary') {
            handlersRef.current.onInningsSummary?.(data);
          }
        } catch {
          // Ignore malformed payloads
        }
      };

      ws.onclose = () => {
        if (unmounted) return;
        clearTimeout(replayTimer);
        isReplayingRef.current = false;
        if (typeof navigator !== 'undefined' && !navigator.onLine) {
          setWsStatus('offline');
          return;
        }
        setWsStatus('reconnecting');
        reconnectTimer = setTimeout(() => {
          retryDelay = Math.min(retryDelay * 2, 15000);
          connect();
        }, retryDelay);
      };

      ws.onerror = () => {
        ws?.close();
      };
    };

    const handleOnline = () => {
      clearTimeout(reconnectTimer);
      retryDelay = 1000;
      connect();
    };

    const handleOffline = () => {
      clearTimeout(reconnectTimer);
      setWsStatus('offline');
      ws?.close();
    };

    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    connect();

    return () => {
      unmounted = true;
      clearTimeout(reconnectTimer);
      clearTimeout(replayTimer);
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      ws?.close();
    };
  }, [matchId]);

  return { wsStatus, lastSeqRef };
};
