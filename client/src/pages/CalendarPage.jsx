import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import EmptyState from '../components/EmptyState.jsx';
import StateMessage from '../components/StateMessage.jsx';
import api from '../services/api.js';
import { formatDate, localDateKey, shiftDate } from '../utils/dateUtils.js';

const weekdays = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
export default function CalendarPage() {
  const [month, setMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selected, setSelected] = useState(localDateKey());
  const [records, setRecords] = useState([]);
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  useEffect(() => { Promise.all([api.get('/periods'), api.get('/predictions/cycle-summary')]).then(([a, b]) => { setRecords(a.data.records); setSummary(b.data.summary); }).catch((e) => setError(e.userMessage)).finally(() => setLoading(false)); }, []);
  const cells = useMemo(() => { const first = new Date(month.getFullYear(), month.getMonth(), 1); const offset = (first.getDay() + 6) % 7; const count = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate(); return [...Array(offset).fill(null), ...Array.from({ length: count }, (_, i) => `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, '0')}-${String(i + 1).padStart(2, '0')}`)]; }, [month]);
  const actualDates = useMemo(() => { const set = new Set(); const today = localDateKey(); for (const record of records) { const end = record.endDate || today; for (let cursor = record.startDate; cursor <= end; cursor = shiftDate(cursor, 1)) set.add(cursor); } return set; }, [records]);
  const predictedDates = useMemo(() => { const set = new Set(); if (summary?.nextPeriodDate) { const count = summary.averagePeriodDuration ? Math.round(summary.averagePeriodDuration) : 1; for (let i = 0; i < count; i += 1) set.add(shiftDate(summary.nextPeriodDate, i)); } return set; }, [summary]);
  const selectedRecord = records.find((item) => selected >= item.startDate && selected <= (item.endDate || localDateKey()));
  const isPrediction = predictedDates.has(selected) && !actualDates.has(selected);
  return <section><div className="page-heading"><div><span className="eyebrow">YOUR MONTH AT A GLANCE</span><h1>Cycle calendar</h1><p>Recorded days and estimated dates, clearly distinguished.</p></div></div><StateMessage loading={loading ? 'Loading your calendar…' : ''} error={error} />{!loading && !records.length && <EmptyState title="Your calendar is ready when you are">Add a period record to see recorded days and, when there is enough history, estimated dates.</EmptyState>}
    {!loading && <div className="calendar-layout"><section className="panel calendar-panel"><div className="month-header"><button className="icon-button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() - 1, 1))} aria-label="Previous month"><ChevronLeft /></button><h2>{month.toLocaleDateString(undefined, { month: 'long', year: 'numeric' })}</h2><button className="icon-button" onClick={() => setMonth(new Date(month.getFullYear(), month.getMonth() + 1, 1))} aria-label="Next month"><ChevronRight /></button></div><div className="calendar-grid">{weekdays.map((day) => <div className="weekday" key={day}>{day}</div>)}{cells.map((date, index) => { const classes = ['calendar-day']; if (!date) classes.push('calendar-blank'); if (date && actualDates.has(date)) classes.push('day-actual'); if (date && predictedDates.has(date) && !actualDates.has(date)) classes.push('day-predicted'); if (date === localDateKey()) classes.push('day-today'); if (date === selected) classes.push('day-selected'); return <button key={date || `blank-${index}`} disabled={!date} className={classes.join(' ')} onClick={() => setSelected(date)}>{date ? Number(date.slice(-2)) : ''}</button>; })}</div><div className="calendar-legend"><span><i className="legend-rose" /> Recorded period</span><span><i className="legend-lilac" /> Estimated period</span><span><i className="legend-today" /> Today</span></div></section><aside className="panel selected-day-panel"><span className="eyebrow">SELECTED DAY</span><h2>{formatDate(selected)}</h2>{selectedRecord ? <><span className="status-chip">Recorded period</span><p>{selectedRecord.flowIntensity ? `${selectedRecord.flowIntensity} flow` : 'Flow not noted'}{selectedRecord.symptoms?.length ? ` · ${selectedRecord.symptoms.join(', ')}` : ''}</p></> : isPrediction ? <><span className="estimate-chip">Estimated date</span><p>This is an estimate based on your saved period history, not a guaranteed date.</p></> : <p>No period record for this day.</p>}{summary?.nextPeriodDate && <div className="next-estimate"><small>Next estimated start</small><strong>{formatDate(summary.nextPeriodDate)}</strong></div>}</aside></div>}
  </section>;
}
