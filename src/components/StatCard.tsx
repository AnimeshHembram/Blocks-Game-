import { memo } from 'react';

interface Props {
  label: string;
  value: number;
  emphasis?: boolean;
}

export const StatCard = memo(function StatCard({ label, value, emphasis }: Props) {
  return (
    <div className={`stat ${emphasis ? 'stat-emphasis' : ''}`}>
      <span className="stat-label">{label}</span>
      {/* Re-keying on change replays the little "tick" animation. */}
      <span className="stat-value" key={value}>
        {value.toLocaleString()}
      </span>
    </div>
  );
});
