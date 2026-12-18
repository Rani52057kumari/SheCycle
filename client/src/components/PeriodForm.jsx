import { useEffect, useState } from 'react';

const symptomOptions = ['Cramps', 'Headache', 'Fatigue', 'Bloating', 'Mood changes', 'Back pain', 'Breast tenderness', 'Acne', 'Nausea', 'Other'];
const empty = { startDate: '', endDate: '', flowIntensity: '', symptoms: [], symptomSeverity: '', symptomDate: '', notes: '' };

export default function PeriodForm({ initialValue, onSave, onCancel, busy }) {
  const [form, setForm] = useState(empty);
  const [error, setError] = useState('');
  useEffect(() => { setForm(initialValue ? { ...empty, ...initialValue, endDate: initialValue.endDate || '', flowIntensity: initialValue.flowIntensity || '', symptoms: initialValue.symptoms || [], symptomSeverity: initialValue.symptomSeverity || '', symptomDate: initialValue.symptomDate || '', notes: initialValue.notes || '' } : empty); setError(''); }, [initialValue]);
  const update = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const toggleSymptom = (symptom) => update('symptoms', form.symptoms.includes(symptom) ? form.symptoms.filter((item) => item !== symptom) : [...form.symptoms, symptom]);
  async function submit(event) {
    event.preventDefault(); setError('');
    if (!form.startDate) return setError('Choose a period start date.');
    if (form.endDate && form.endDate < form.startDate) return setError('End date cannot be before start date.');
    if (form.endDate && Math.round((new Date(`${form.endDate}T00:00:00`) - new Date(`${form.startDate}T00:00:00`)) / 86400000) + 1 > 100) return setError('Please check the period end date.');
    try { await onSave({ ...form, endDate: form.endDate || null }); }
    catch (err) { setError(err.userMessage || 'Could not save this record.'); }
  }
  const duration = form.startDate && form.endDate && form.endDate >= form.startDate ? Math.round((new Date(`${form.endDate}T00:00:00`) - new Date(`${form.startDate}T00:00:00`)) / 86400000) + 1 : null;
  return <form className="period-form" onSubmit={submit}>
    <div className="form-grid"><label>Period start date<input required type="date" value={form.startDate} onChange={(e) => update('startDate', e.target.value)} /></label><label>Period end date <span className="field-hint">optional while ongoing</span><input type="date" min={form.startDate || undefined} value={form.endDate} onChange={(e) => update('endDate', e.target.value)} /></label></div>
    {duration && <p className="form-hint">Recorded duration: {duration} {duration === 1 ? 'day' : 'days'}.</p>}
    <label>Flow intensity<select value={form.flowIntensity} onChange={(e) => update('flowIntensity', e.target.value)}><option value="">Not recorded</option><option value="light">Light</option><option value="medium">Medium</option><option value="heavy">Heavy</option></select></label>
    <fieldset><legend>Symptoms</legend><div className="symptom-grid">{symptomOptions.map((item) => <label className="check-option" key={item}><input type="checkbox" checked={form.symptoms.includes(item)} onChange={() => toggleSymptom(item)} />{item}</label>)}</div></fieldset>
    <div className="form-grid"><label>Symptom severity<select value={form.symptomSeverity} onChange={(e) => update('symptomSeverity', e.target.value)}><option value="">Not recorded</option><option value="mild">Mild</option><option value="moderate">Moderate</option><option value="severe">Severe</option></select></label><label>Symptom date<input type="date" value={form.symptomDate} onChange={(e) => update('symptomDate', e.target.value)} /></label></div>
    <label>Notes<textarea maxLength={1000} rows="3" value={form.notes} onChange={(e) => update('notes', e.target.value)} placeholder="Anything you would like to remember…" /></label>
    {error && <p className="form-error" role="alert">{error}</p>}
    <div className="form-actions"><button className="button" disabled={busy}>{busy ? 'Saving…' : initialValue ? 'Save changes' : 'Save period record'}</button>{onCancel && <button className="button button-quiet" type="button" onClick={onCancel}>Cancel</button>}</div>
  </form>;
}
