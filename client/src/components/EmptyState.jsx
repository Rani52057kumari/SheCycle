import { Flower2 } from 'lucide-react';

export default function EmptyState({ title, children, action }) {
  return <div className="empty-state"><span className="empty-icon"><Flower2 size={22} /></span><h3>{title}</h3>{children && <p>{children}</p>}{action}</div>;
}
