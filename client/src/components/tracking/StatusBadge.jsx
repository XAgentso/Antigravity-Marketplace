const statusConfig = {
  PLACED:    { label: 'Placed',    classes: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  CONFIRMED: { label: 'Confirmed', classes: 'bg-purple-500/20 text-purple-400 border-purple-500/30' },
  PACKED:    { label: 'Packed',    classes: 'bg-amber-500/20 text-amber-400 border-amber-500/30' },
  SHIPPED:   { label: 'Shipped',   classes: 'bg-teal-500/20 text-teal-400 border-teal-500/30' },
  DELIVERED: { label: 'Delivered', classes: 'bg-green-500/20 text-green-400 border-green-500/30' },
  CANCELLED: { label: 'Cancelled', classes: 'bg-red-500/20 text-red-400 border-red-500/30' },
  PENDING:   { label: 'Pending',   classes: 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30' },
  PROCESSING:{ label: 'Processing',classes: 'bg-blue-500/20 text-blue-400 border-blue-500/30' },
  COMPLETED: { label: 'Completed', classes: 'bg-green-500/20 text-green-400 border-green-500/30' },
  FAILED:    { label: 'Failed',    classes: 'bg-red-500/20 text-red-400 border-red-500/30' },
  REFUNDED:  { label: 'Refunded',  classes: 'bg-orange-500/20 text-orange-400 border-orange-500/30' },
  PAID:      { label: 'Paid',      classes: 'bg-green-500/20 text-green-400 border-green-500/30' },
  APPROVED:  { label: 'Approved',  classes: 'bg-green-500/20 text-green-400 border-green-500/30' },
  REJECTED:  { label: 'Rejected',  classes: 'bg-red-500/20 text-red-400 border-red-500/30' },
};

const StatusBadge = ({ status, size = 'sm' }) => {
  const config = statusConfig[status] || { label: status, classes: 'bg-slate-700 text-slate-400' };
  const sizeClasses = size === 'lg' ? 'px-3 py-1.5 text-sm' : 'px-2.5 py-1 text-xs';

  return (
    <span className={`inline-flex items-center font-semibold rounded-full border ${sizeClasses} ${config.classes}`}>
      <span className="w-1.5 h-1.5 rounded-full bg-current mr-1.5 opacity-70" />
      {config.label}
    </span>
  );
};

export default StatusBadge;
