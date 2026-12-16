export default function DashboardCard({ icon: Icon, label, value, note, tone = 'rose' }) {
  return <article className={`metric-card tone-${tone}`}><span className="metric-icon"><Icon size={19} /></span><div className="metric-label">{label}</div><div className="metric-value">{value ?? '—'}</div>{note && <div className="metric-note">{note}</div>}</article>;
}
