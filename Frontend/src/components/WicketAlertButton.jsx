import { useState } from 'react';
import { Bell, BellOff } from 'lucide-react';
import { requestNotificationPermission } from '../utils/notifications';

export default function WicketAlertButton() {
  const [permission, setPermission] = useState(() => {
    if (typeof window === 'undefined' || !('Notification' in window)) return 'unsupported';
    return Notification.permission;
  });

  if (permission === 'unsupported') {
    return null;
  }

  const handleClick = async () => {
    const result = await requestNotificationPermission();
    setPermission(result);
  };

  const isGranted = permission === 'granted';
  const isDenied = permission === 'denied';

  return (
    <button
      type="button"
      onClick={handleClick}
      disabled={isDenied}
      aria-label={isGranted ? 'Wicket alerts enabled' : 'Enable wicket alerts'}
      title={isDenied ? 'Notifications blocked in browser settings' : undefined}
      className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-medium transition ${
        isGranted
          ? 'border-orange-200 bg-orange-50 text-orange-700'
          : isDenied
            ? 'cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400'
            : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
      }`}
    >
      {isDenied ? <BellOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Bell className="h-3.5 w-3.5" aria-hidden="true" />}
      <span>
        {isGranted ? 'Wicket Alerts On' : isDenied ? 'Alerts Blocked' : 'Enable Wicket Alerts'}
      </span>
    </button>
  );
}
