// NotificationToast.tsx — Global toast notification system for Sentinel AI
import { useState, useCallback, useEffect, useRef } from 'react';

export type NotifType = 'info' | 'success' | 'warning' | 'danger';

export interface Notification {
  id: string;
  type: NotifType;
  title: string;
  message: string;
  timestamp: number;
  duration?: number; // ms, default 4000
}

interface NotificationToastProps {
  notifications: Notification[];
  onDismiss: (id: string) => void;
}

const ICONS: Record<NotifType, string> = {
  info: '📡',
  success: '✅',
  warning: '⚠️',
  danger: '🚨',
};

export function NotificationToast({ notifications, onDismiss }: NotificationToastProps) {
  return (
    <div className="notif-container" id="notification-container">
      {notifications.slice(0, 5).map((n) => (
        <NotifItem key={n.id} notification={n} onDismiss={onDismiss} />
      ))}
    </div>
  );
}

function NotifItem({ notification, onDismiss }: { notification: Notification; onDismiss: (id: string) => void }) {
  const [exiting, setExiting] = useState(false);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const dur = notification.duration ?? 4000;
    timerRef.current = setTimeout(() => {
      setExiting(true);
      setTimeout(() => onDismiss(notification.id), 300);
    }, dur);
    return () => { if (timerRef.current) clearTimeout(timerRef.current); };
  }, [notification.id, notification.duration, onDismiss]);

  const handleClose = () => {
    setExiting(true);
    setTimeout(() => onDismiss(notification.id), 300);
  };

  const timeFmt = new Date(notification.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });

  return (
    <div className={`notif-item notif-${notification.type} ${exiting ? 'notif-exit' : 'notif-enter'}`}>
      <div className="notif-icon">{ICONS[notification.type]}</div>
      <div className="notif-body">
        <div className="notif-title">{notification.title}</div>
        <div className="notif-msg">{notification.message}</div>
        <div className="notif-time">{timeFmt}</div>
      </div>
      <button className="notif-close" onClick={handleClose}>✕</button>
      <div className="notif-progress">
        <div
          className="notif-progress-bar"
          style={{ animationDuration: `${notification.duration ?? 4000}ms` }}
        />
      </div>
    </div>
  );
}

// ─── Hook ───
let notifCounter = 0;
export function useNotifications() {
  const [notifications, setNotifications] = useState<Notification[]>([]);

  const addNotification = useCallback((type: NotifType, title: string, message: string, duration?: number) => {
    const id = `notif-${++notifCounter}-${Date.now()}`;
    setNotifications(prev => [{ id, type, title, message, timestamp: Date.now(), duration }, ...prev].slice(0, 8));
  }, []);

  const dismissNotification = useCallback((id: string) => {
    setNotifications(prev => prev.filter(n => n.id !== id));
  }, []);

  return { notifications, addNotification, dismissNotification };
}
