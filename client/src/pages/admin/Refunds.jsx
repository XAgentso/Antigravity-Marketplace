import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../../lib/axios';
import StatusBadge from '../../components/tracking/StatusBadge';
import Loader from '../../components/ui/Loader';

const Refunds = () => {
  const queryClient = useQueryClient();

  const { data: refunds, isLoading } = useQuery({
    queryKey: ['admin-refunds'],
    queryFn: () => api.get('/admin/refunds').then((r) => r.data),
    staleTime: 30_000,
  });

  const { mutate: approveRefund, isPending: approving } = useMutation({
    mutationFn: (id) => api.post(`/admin/refunds/${id}/approve`).then((r) => r.data),
    onSuccess: () => {
      toast.success('Refund approved and processed');
      queryClient.invalidateQueries({ queryKey: ['admin-refunds'] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to approve'),
  });

  const { mutate: rejectRefund, isPending: rejecting } = useMutation({
    mutationFn: ({ id, reason }) => api.post(`/admin/refunds/${id}/reject`, { reason }).then((r) => r.data),
    onSuccess: () => {
      toast.success('Refund rejected');
      queryClient.invalidateQueries({ queryKey: ['admin-refunds'] });
    },
    onError: () => toast.error('Failed to reject'),
  });

  const handleApprove = (refund) => {
    if (confirm(`Approve refund of ₹${Number(refund.amount).toLocaleString('en-IN')}?`)) {
      approveRefund(refund.id);
    }
  };

  const handleReject = (refund) => {
    const reason = prompt('Enter rejection reason:');
    if (reason) rejectRefund({ id: refund.id, reason });
  };

  return (
    <div className="min-h-screen bg-slate-950 pt-20 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold mb-8">Refund Requests</h1>

        {isLoading ? <Loader text="Loading refunds..." /> : (
          <div className="card overflow-hidden p-0">
            <table className="w-full text-sm">
              <thead className="bg-slate-800/50">
                <tr>
                  <th className="text-left p-4 text-slate-400">Buyer</th>
                  <th className="text-left p-4 text-slate-400">Order</th>
                  <th className="text-right p-4 text-slate-400">Amount</th>
                  <th className="text-left p-4 text-slate-400">Reason</th>
                  <th className="text-center p-4 text-slate-400">Status</th>
                  <th className="text-right p-4 text-slate-400">Date</th>
                  <th className="text-right p-4 text-slate-400">Actions</th>
                </tr>
              </thead>
              <tbody>
                {refunds?.length === 0 && (
                  <tr><td colSpan={7} className="text-center py-12 text-slate-400">No refund requests</td></tr>
                )}
                {refunds?.map((refund) => (
                  <tr key={refund.id} className="table-row">
                    <td className="p-4">
                      <p className="font-medium text-slate-200">{refund.order?.buyer?.name}</p>
                      <p className="text-xs text-slate-500">{refund.order?.buyer?.email}</p>
                    </td>
                    <td className="p-4 font-mono text-xs text-slate-300">
                      #{refund.orderId?.slice(0, 8).toUpperCase()}
                    </td>
                    <td className="p-4 text-right font-semibold text-brand-400">
                      ₹{Number(refund.amount).toLocaleString('en-IN')}
                    </td>
                    <td className="p-4 max-w-xs">
                      <p className="text-slate-300 text-xs line-clamp-2">{refund.reason}</p>
                    </td>
                    <td className="p-4 text-center"><StatusBadge status={refund.status} /></td>
                    <td className="p-4 text-right text-xs text-slate-400">
                      {format(new Date(refund.createdAt), 'dd MMM yyyy')}
                    </td>
                    <td className="p-4">
                      {refund.status === 'PENDING' && (
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => handleApprove(refund)}
                            disabled={approving}
                            className="text-xs text-green-400 hover:bg-green-500/10 px-3 py-1.5 rounded-lg transition-colors"
                            id={`approve-refund-${refund.id}`}
                          >
                            Approve
                          </button>
                          <button
                            onClick={() => handleReject(refund)}
                            disabled={rejecting}
                            className="text-xs text-red-400 hover:bg-red-500/10 px-3 py-1.5 rounded-lg transition-colors"
                            id={`reject-refund-${refund.id}`}
                          >
                            Reject
                          </button>
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default Refunds;
