import { useEffect, useState } from 'react';
import { Bell, ShieldCheck, Trash2 } from 'lucide-react';
import api from '../services/api.js';
import { getSettings, saveSettings } from '../services/notificationService.js';
import { disablePushNotifications, enablePushNotifications } from '../services/pushService.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext.jsx';

export default function Settings() {
  const [settings, setSettings] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [customTitle, setCustomTitle] = useState('');
  const [customMessage, setCustomMessage] = useState('');
  const [customDate, setCustomDate] = useState('');
  const { setUser } = useAuth();
  const navigate = useNavigate();
  const { setLanguage, t } = useLanguage();
  useEffect(() => { getSettings().then(setSettings).catch((e) => setError(e.userMessage)).finally(() => setLoading(false)); }, []);
  async function update(key, value) {
    setMessage(''); setError(''); setBusy(true);
    try {
      if (key === 'browserNotificationEnabled' && value) {
        if (!('Notification' in window)) throw new Error('Browser notifications are not supported in this browser.');
        const permission = await Notification.requestPermission();
        if (permission !== 'granted') throw new Error('Notification permission was not granted. You can enable it in your browser settings.');
        try { await enablePushNotifications(); } catch { /* Local browser notifications remain available without server push configuration. */ }
      }
      if (key === 'browserNotificationEnabled' && !value) await disablePushNotifications();
      const saved = await saveSettings({ [key]: value });
      setSettings(saved);
      if (key === 'language') setLanguage(value);
      setMessage('Your preference has been saved.');
    } catch (e) { setError(e.userMessage || e.message); }
    finally { setBusy(false); }
  }
  async function addCustomReminder(event) {
    event.preventDefault();
    if (!customTitle.trim() || !customMessage.trim() || !customDate) return setError('Complete the custom reminder title, message, and date.');
    setBusy(true); setError('');
    try {
      const next = [...(settings.customReminders || []), { title: customTitle.trim(), message: customMessage.trim(), date: customDate, enabled: true }];
      const saved = await saveSettings({ customReminders: next });
      setSettings(saved); setCustomTitle(''); setCustomMessage(''); setCustomDate('');
      setMessage('Custom reminder saved.');
    } catch (e) { setError(e.userMessage || e.message); }
    finally { setBusy(false); }
  }
  async function deleteAccount(event) {
    event.preventDefault();
    setBusy(true); setError('');
    try { await api.delete('/account', { data: { password: deletePassword } }); setUser(null); navigate('/', { replace: true }); }
    catch (e) { setError(e.userMessage || 'Account deletion failed.'); }
    finally { setBusy(false); }
  }
  return <section><div className="page-heading"><div><span className="eyebrow">YOUR ACCOUNT, YOUR CHOICES</span><h1>{t('settings')}</h1><p>Choose how SheCycle supports you and manages your information.</p></div></div>{loading ? <p className="inline-state">Loading preferences…</p> : settings && <><div className="settings-group"><div className="settings-group-title"><div><h2>{t('language')}</h2><p>Choose the language used by SheCycle.</p></div></div><div className="setting-row"><div><strong>{t('language')}</strong><small>Saved to your account.</small></div><select value={settings.language || 'en'} disabled={busy} onChange={(e) => update('language', e.target.value)}><option value="en">{t('english')}</option><option value="hi">{t('hindi')}</option></select></div></div><div className="settings-group"><div className="settings-group-title"><span className="settings-icon"><Bell size={18} /></span><div><h2>Reminders</h2><p>Gentle reminders use your estimates and can vary.</p></div></div><SettingToggle label="Enable in-app reminders" checked={settings.reminderEnabled} disabled={busy} onChange={(v) => update('reminderEnabled', v)} /><div className="setting-row"><div><strong>Remind me before estimated date</strong><small>Choose the number of days in advance.</small></div><select value={settings.reminderDaysBefore} disabled={busy} onChange={(e) => update('reminderDaysBefore', Number(e.target.value))}>{[1,2,3,4,5,7,10,14].map((days) => <option key={days} value={days}>{days} days</option>)}</select></div><SettingToggle label="Upcoming period reminders" checked={settings.upcomingPeriodReminders !== false} disabled={busy} onChange={(v) => update('upcomingPeriodReminders', v)} /><SettingToggle label="Expected-period reminders" checked={settings.expectedPeriodReminders !== false} disabled={busy} onChange={(v) => update('expectedPeriodReminders', v)} /><SettingToggle label="Late-period reminders" checked={settings.latePeriodReminders !== false} disabled={busy} onChange={(v) => update('latePeriodReminders', v)} /><SettingToggle label="Browser notifications" detail="Show private, non-specific alerts while SheCycle is open. Browser permission is required." checked={settings.browserNotificationEnabled} disabled={busy} onChange={(v) => update('browserNotificationEnabled', v)} /></div>
    <div className="settings-group"><div className="settings-group-title"><div><h2>Custom reminders</h2><p>Add a private check-in on a date you choose.</p></div></div><form className="custom-reminder-form" onSubmit={addCustomReminder}><label>Title<input value={customTitle} maxLength={120} onChange={(e) => setCustomTitle(e.target.value)} disabled={busy} /></label><label>Date<input type="date" value={customDate} onChange={(e) => setCustomDate(e.target.value)} disabled={busy} /></label><label>Message<textarea rows="2" maxLength={500} value={customMessage} onChange={(e) => setCustomMessage(e.target.value)} disabled={busy} /></label><button className="button" disabled={busy}>Add reminder</button></form>{settings.customReminders?.length > 0 && <div className="custom-reminder-list">{settings.customReminders.map((item, index) => <SettingToggle key={`${item.title}-${item.date}-${index}`} label={item.title} detail={item.message} checked={item.enabled !== false} disabled={busy} onChange={async (enabled) => { const customReminders = settings.customReminders.map((value, position) => position === index ? { ...value, enabled } : value); try { setSettings(await saveSettings({ customReminders })); } catch (e) { setError(e.userMessage); } }} />)}</div>}</div>
    <div className="settings-group"><div className="settings-group-title"><span className="settings-icon lavender"><ShieldCheck size={18} /></span><div><h2>SheCycle AI privacy</h2><p>Your cycle history is never automatically shared with the assistant.</p></div></div><SettingToggle label="Save AI chat history" detail="When off, messages are used only to answer the current question and are not saved." checked={settings.chatbotHistoryEnabled} disabled={busy} onChange={(v) => update('chatbotHistoryEnabled', v)} /></div><div className="settings-group danger-settings"><div className="settings-group-title"><span className="settings-icon danger"><Trash2 size={18} /></span><div><h2>Delete your account</h2><p>Permanently remove your account, period records, notifications, settings, and saved chat.</p></div></div><button className="button button-danger" disabled={busy} onClick={() => { setDeletePassword(''); setDeleteOpen(true); }}>Delete account and data</button></div>{message && <p className="success-message" role="status">{message}</p>}{error && <p className="form-error" role="alert">{error}</p>}</>}{deleteOpen && <div className="dialog-backdrop"><form className="confirm-dialog" role="dialog" aria-modal="true" aria-labelledby="delete-title" onSubmit={deleteAccount}><h2 id="delete-title">Permanently delete your account?</h2><p>This removes your SheCycle account and all saved health data. This cannot be undone.</p><label>Password<input autoFocus type="password" autoComplete="current-password" required value={deletePassword} onChange={(e) => setDeletePassword(e.target.value)} /></label>{error && <p className="form-error" role="alert">{error}</p>}<div className="form-actions"><button className="button button-danger" disabled={busy}>{busy ? 'Deleting…' : 'Permanently delete'}</button><button type="button" className="button button-quiet" disabled={busy} onClick={() => setDeleteOpen(false)}>Cancel</button></div></form></div>}</section>;
}

function SettingToggle({ label, detail, checked, disabled, onChange }) {
  return <label className="setting-row toggle-row"><span><strong>{label}</strong>{detail && <small>{detail}</small>}</span><input type="checkbox" role="switch" checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} /></label>;
}
