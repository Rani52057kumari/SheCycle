import { useCallback, useEffect, useState } from 'react';
import { Bell, Check, Trash2 } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import StateMessage from '../components/StateMessage.jsx';
import { deleteNotification, getNotifications, getSettings, markNotificationRead } from '../services/notificationService.js';
import { formatDate } from '../utils/dateUtils.js';

export default function Notifications() {
  const [items, setItems] = useState([]);
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const load = useCallback(async () => { try { const [notifications, prefs] = await Promise.all([getNotifications(), getSettings()]); setItems(notifications); setSettings(prefs); } catch (e) { setError(e.userMessage); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => {
    if (!settings?.browserNotificationEnabled || !('Notification' in window) || Notification.permission !== 'granted') return;
    for (const item of items.filter((notification) => !notification.isRead)) {
      const key = `shecycle_notice_${item._id}`;
      if (!sessionStorage.getItem(key)) { new Notification('A SheCycle reminder is ready', { body: 'Open SheCycle to view your private reminder.' }); sessionStorage.setItem(key, 'seen'); }
    }
  }, [items, settings]);
  async function markRead(item) { try { await markNotificationRead(item._id); setItems((all) => all.map((value) => value._id === item._id ? { ...value, isRead: true } : value)); } catch (e) { setError(e.userMessage); } }
  async function remove(item) { try { await deleteNotification(item._id); setItems((all) => all.filter((value) => value._id !== item._id)); } catch (e) { setError(e.userMessage); } }
  return <section><div className="page-heading"><div><span className="eyebrow">GENTLE CHECK-INS</span><h1>Notifications</h1><p>Private reminders based on your saved cycle estimates.</p></div><span className="unread-count">{items.filter((item) => !item.isRead).length} unread</span></div><StateMessage loading={loading ? 'Checking your reminders…' : ''} error={error} />{!loading && !items.length && <EmptyState title="No reminders right now">When you have a cycle estimate and reminders are enabled, they will appear here.</EmptyState>}<div className="notification-list">{items.map((item) => <article className={`notification-card ${item.isRead ? '' : 'notification-unread'}`} key={item._id}><span className="notification-icon"><Bell size={18} /></span><div className="notification-body"><div className="notification-title-row"><h2>{item.title}</h2>{!item.isRead && <span className="unread-dot" />}</div><p>{item.message}</p><small>{formatDate(item.createdAt, { month: 'short', day: 'numeric', year: 'numeric' })}</small></div><div className="record-actions">{!item.isRead && <button className="icon-button" onClick={() => markRead(item)} aria-label="Mark as read"><Check size={17} /></button>}<button className="icon-button danger-icon" onClick={() => remove(item)} aria-label="Delete notification"><Trash2 size={17} /></button></div></article>)}</div></section>;
}
