export default function Skeleton({ rows = 4, label }: { rows?: number; label: string }) {
  return <div className="skeleton-list" role="status"><span className="sr-only">{label}</span>{Array.from({ length: rows }, (_, row) => <div className="skeleton-row" key={row} aria-hidden="true"><i /><span><i /><i /></span></div>)}</div>;
}
