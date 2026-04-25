import { format } from 'date-fns';
import StatusBadge from './StatusBadge';

const statusIcons = {
  PLACED:    '📦',
  CONFIRMED: '✅',
  PACKED:    '📫',
  SHIPPED:   '🚚',
  DELIVERED: '🎉',
  CANCELLED: '❌',
};

const OrderTimeline = ({ entries = [] }) => {
  if (!entries.length) return null;

  return (
    <div className="space-y-0">
      {entries.map((entry, idx) => (
        <div key={entry.id} className="flex gap-4">
          {/* Connector */}
          <div className="flex flex-col items-center">
            <div className="w-8 h-8 rounded-full bg-slate-800 border-2 border-brand-500 flex items-center justify-center text-sm">
              {statusIcons[entry.status] || '•'}
            </div>
            {idx < entries.length - 1 && (
              <div className="w-0.5 flex-1 bg-slate-700 my-1" />
            )}
          </div>
          {/* Content */}
          <div className="pb-6 flex-1">
            <div className="flex items-center gap-2 mb-1">
              <StatusBadge status={entry.status} />
              <span className="text-xs text-slate-500">
                {format(new Date(entry.createdAt), 'dd MMM yyyy, HH:mm')}
              </span>
            </div>
            {entry.note && (
              <p className="text-sm text-slate-400">{entry.note}</p>
            )}
            {entry.changedBy && (
              <p className="text-xs text-slate-600 mt-0.5">by {entry.changedBy.name}</p>
            )}
          </div>
        </div>
      ))}
    </div>
  );
};

export default OrderTimeline;
