export const requestNotificationPermission = async () => {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  if (Notification.permission === 'granted') {
    return 'granted';
  }
  return Notification.requestPermission();
};

export const notifyWicket = (ball) => {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission !== 'granted') return;

  const snap = ball.scoreSnapshot || {};
  const score =
    snap.runs !== undefined
      ? `${snap.runs}/${snap.wickets ?? 0}${snap.overs ? ` (${snap.overs})` : ''}`
      : 'Live';

  const notification = new Notification('WICKET! 🏏', {
    body: `${ball.bowler} gets ${ball.batsman} out! Score: ${score}`,
    tag: `wicket-${ball.matchId || 'demo'}-${ball.seq}`,
    renotify: false,
  });

  notification.onclick = () => {
    window.focus();
    notification.close();
  };
};
