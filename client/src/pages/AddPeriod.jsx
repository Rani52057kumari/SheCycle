import { useCallback, useEffect, useState } from 'react';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import PeriodForm from '../components/PeriodForm.jsx';
import EmptyState from '../components/EmptyState.jsx';
import StateMessage from '../components/StateMessage.jsx';
import { deletePeriod, getPeriods, savePeriod } from '../services/periodService.js';
import { formatDate } from '../utils/dateUtils.js';

export default function AddPeriod() {
  const [records, setRecords] = useState([]);
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const load = useCallback(async () => { setError(''); try { setRecords(await getPeriods()); } catch (e) { setError(e.userMessage); } finally { setLoading(false); } }, []);
  useEffect(() => { load(); }, [load]);
  async function submit(value) { setBusy(true); try { await savePeriod({ ...value, _id: editing?._id }); setFormOpen(false); setEditing(null); await load(); } finally { setBusy(false); } }
  function edit(record) { setEditing(record); setFormOpen(true); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  async function remove(record) { if (!window.confirm(`Delete the period record starting ${formatDate(record.startDate)}? This cannot be undone.`)) return; try { await deletePeriod(record._id); await load(); } catch (e) { setError(e.userMessage); } }
  return <section><div className="page-heading"><div><span className="eyebrow">YOUR PERSONAL RECORD</span><h1>Period records</h1><p>Add dates and notes to understand your cycle over time.</p></div>{!formOpen && <button className="button" onClick={() => { setEditing(null); setFormOpen(true); }}><Plus size={17} /> Add period</button>}</div>
    {formOpen && <section className="panel form-panel"><div className="panel-heading"><div><span className="eyebrow">{editing ? 'UPDATE YOUR NOTES' : 'NEW PERIOD RECORD'}</span><h2>{editing ? 'Edit period record' : 'Add a period'}</h2></div></div><PeriodForm initialValue={editing} onSave={submit} onCancel={() => { setFormOpen(false); setEditing(null); }} busy={busy} /></section>}
    <StateMessage loading={loading ? 'Loading your records…' : ''} error={!records.length ? error : ''} />{!loading && !records.length && !error && <EmptyState title="No period records yet">When you are ready, add a start date. You can leave the end date blank while your period is ongoing.</EmptyState>}
    {records.length > 0 && <div className="record-list">{records.map((record) => <article className="record-card" key={record._id}><span className="record-mark">✿</span><div className="record-main"><div className="record-title"><h2>{formatDate(record.startDate)}</h2>{!record.endDate && <span className="status-chip">Ongoing</span>}</div><p>{record.endDate ? `${record.duration || '—'} days · Ended ${formatDate(record.endDate)}` : 'End date not added yet'}{record.flowIntensity ? ` · ${record.flowIntensity} flow` : ''}</p>{record.symptoms?.length > 0 && <p className="record-detail"><strong>Symptoms:</strong> {record.symptoms.join(', ')}{record.symptomSeverity ? ` · ${record.symptomSeverity}` : ''}{record.symptomDate ? ` · ${formatDate(record.symptomDate)}` : ''}</p>}{record.notes && <p className="record-detail"><strong>Notes:</strong> {record.notes}</p>}</div><div className="record-actions"><button className="icon-button" onClick={() => edit(record)} aria-label="Edit period record"><Pencil size={17} /></button><button className="icon-button danger-icon" onClick={() => remove(record)} aria-label="Delete period record"><Trash2 size={17} /></button></div></article>)}</div>}
  </section>;
}
