export default function StateMessage({ error, loading, children }) {
  if (loading) return <p className="inline-state">{loading}</p>;
  if (error) return <p className="inline-error" role="alert">{error}</p>;
  return children || null;
}
