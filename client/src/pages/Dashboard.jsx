import { useEffect, useState } from 'react';
import { Activity, CalendarClock, CalendarDays, Clock3, Download, Plus, Sparkles } from 'lucide-react';
import { Link } from 'react-router-dom';
import DashboardCard from '../components/DashboardCard.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StateMessage from '../components/StateMessage.jsx';
import api from '../services/api.js';
import { calendarDaysBetween, formatDate, localDateKey } from '../utils/dateUtils.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useLanguage } from '../context/LanguageContext.jsx';

export default function Dashboard() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [reportBusy, setReportBusy] = useState(false);
  useEffect(() => { Promise.all([api.get('/periods'), api.get('/predictions/cycle-summary')]).then(([periods, result]) => { setRecords(periods.data.records); setSummary(result.data.summary); }).catch((e) => setError(e.userMessage)).finally(() => setLoading(false)); }, []);
  const currentCycleDay = summary?.latestPeriodStart ? calendarDaysBetween(summary.latestPeriodStart, localDateKey()) + 1 : null;
  const daysUntil = summary?.nextPeriodDate ? calendarDaysBetween(localDateKey(), summary.nextPeriodDate) : null;
  async function downloadReport() {
    setReportBusy(true); setError('');
    try {
      const response = await api.get('/predictions/report/pdf', { responseType: 'blob' });
      const url = URL.createObjectURL(response.data);
      const link = document.createElement('a');
      link.href = url; link.download = 'shecycle-period-report.pdf';
      document.body.appendChild(link); link.click(); link.remove();
      URL.revokeObjectURL(url);
    } catch (e) {
      let message = e.userMessage || 'Could not download the report.';
      if (e.response?.data instanceof Blob) {
        try {
          const payload = JSON.parse(await e.response.data.text());
          if (typeof payload.message === 'string') message = payload.message;
        } catch { /* Keep the fallback message when the server response is not JSON. */ }
      }
      setError(message);
    }
    finally { setReportBusy(false); }
  }
  return <section><div className="page-heading"><div><span className="eyebrow">YOUR CYCLE OVERVIEW</span><h1>Welcome, {user?.name?.split(' ')[0]} <span className="heading-flower">✿</span></h1><p>A little check-in with your cycle, whenever you are ready.</p></div><div className="heading-actions"><button className="button button-quiet" onClick={downloadReport} disabled={reportBusy}><Download size={17} /> {reportBusy ? 'Preparing…' : t('downloadReport')}</button><Link className="button" to="/periods"><Plus size={17} /> {t('addPeriod')}</Link></div></div>
    <StateMessage loading={loading ? 'Gathering your cycle notes…' : ''} error={error} />{!loading && !error && records.length === 0 && <div className="welcome-panel"><div><span className="welcome-kicker">A fresh start</span><h2>Your cycle story begins with one date.</h2><p>Add your latest period start to create a private record. SheCycle will only show estimates when there is enough history.</p><Link className="button" to="/periods">Add your first period <Plus size={16} /></Link></div><div className="welcome-art">✿</div></div>}
    {!loading && summary && records.length > 0 && <><div className="metric-grid"><DashboardCard icon={CalendarClock} label="Next estimated period" value={summary.nextPeriodDate ? formatDate(summary.nextPeriodDate, { month: 'short', day: 'numeric' }) : 'Not enough data'} note={summary.nextPeriodDate ? (daysUntil < 0 ? 'Estimated date has passed' : daysUntil === 0 ? 'Estimated for today' : `${daysUntil} days away`) : 'Add another record to begin'} /><DashboardCard icon={Activity} label="Current cycle day" value={currentCycleDay ? `Day ${currentCycleDay}` : '—'} note="Counted from your latest start date" tone="lavender" /><DashboardCard icon={Clock3} label="Average cycle" value={summary.averageCycleLength ? `${summary.averageCycleLength} days` : '—'} note={summary.cycleCount ? `From ${summary.cycleCount} recorded cycle${summary.cycleCount === 1 ? '' : 's'}` : 'More records needed'} tone="peach" /><DashboardCard icon={CalendarDays} label="Average period" value={summary.averagePeriodDuration ? `${summary.averagePeriodDuration} days` : '—'} note="Only completed records are included" tone="green" /><DashboardCard icon={CalendarClock} label="Latest start timing" value={summary.latestStartTiming ? ({ early: 'Earlier', around: 'Around estimate', later: 'Later' }[summary.latestStartTiming.status]) : 'Not enough data'} note={summary.latestStartTiming ? 'Compared with an earlier estimate; not a diagnosis' : 'More cycle history needed'} /></div><div className="dashboard-grid"><section className="panel history-panel"><div className="panel-heading"><div><span className="eyebrow">RECENT NOTES</span><h2>Period history</h2></div><Link to="/periods" className="subtle-link">View all</Link></div><div className="history-list">{records.slice(0, 5).map((record) => <div className="history-row" key={record._id}><span className="history-dot" /><div><strong>{formatDate(record.startDate)}</strong><small>{record.endDate ? `${record.duration || '—'} days · ${record.flowIntensity || 'Flow not noted'}` : 'Ongoing · end date not added'}</small></div><span className="history-symptoms">{record.symptoms?.slice(0, 2).join(', ') || 'No symptoms noted'}</span></div>)}</div></section><section className="panel estimate-panel"><span className="feature-icon"><Sparkles size={20} /></span><span className="eyebrow">A NOTE ABOUT ESTIMATES</span><h2>{summary.confidence === 'moderate' ? 'Your pattern is taking shape.' : 'Every cycle has its own rhythm.'}</h2><p>{summary.confidenceNote}</p><Link className="subtle-link" to="/analytics">Explore cycle insights <span>→</span></Link></section></div></>}
    <div className="quick-links"><Link to="/calendar"><CalendarDays size={18} /><span><strong>Cycle calendar</strong><small>See recorded and estimated dates</small></span><span className="quick-arrow">→</span></Link><Link to="/chatbot"><Sparkles size={18} /><span><strong>Ask SheCycle AI</strong><small>Get gentle educational guidance</small></span><span className="quick-arrow">→</span></Link></div>
  </section>;
}
