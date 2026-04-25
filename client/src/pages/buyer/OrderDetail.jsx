import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { useQuery, useQueryClient, useMutation } from '@tanstack/react-query';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import { ArrowLeftIcon } from '@heroicons/react/24/outline';
import api from '../../lib/axios';
import StatusBadge from '../../components/tracking/StatusBadge';
import OrderTimeline from '../../components/tracking/OrderTimeline';
import Loader from '../../components/ui/Loader';
import { useSocket } from '../../hooks/useSocket';

const OrderDetail = () => {
  const { id } = useParams();
  const queryClient = useQueryClient();
  const { on, off, joinRoom, leaveRoom } = useSocket();
  const [showRefundModal, setShowRefundModal] = useState(false);
  const [refundReason, setRefundReason] = useState('');
  const [refundAmount, setRefundAmount] = useState('');

  const { data: order, isLoading, isError } = useQuery({
    queryKey: ['order', id],
    queryFn: () => api.get(`/orders/${id}`).then((r) => r.data),
    staleTime: 10_000,
  });

  // Real-time socket
  useEffect(() => {
    joinRoom(id);
    const handler = () => {
      queryClient.invalidateQueries({ queryKey: ['order', id] });
    };
    on('order:status_updated', handler);
    return () => {
      off('order:status_updated', handler);
      leaveRoom(id);
    };
  }, [id]);

  const { mutate: requestRefund, isPending: refundPending } = useMutation({
    mutationFn: (data) => api.post(`/orders/${id}/refund-request`, data).then((r) => r.data),
    onSuccess: () => {
      toast.success('Refund request submitted');
      setShowRefundModal(false);
      queryClient.invalidateQueries({ queryKey: ['order', id] });
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to submit refund'),
  });

  if (isLoading) return <div className="min-h-screen bg-slate-950 pt-20 flex items-center justify-center"><Loader text="Loading order..." /></div>;
  if (isError || !order) return <div className="min-h-screen bg-slate-950 pt-20 flex items-center justify-center text-slate-400">Order not found.</div>;

  const hasRefund = order.refunds?.length > 0;
  const canRefund = order.status === 'DELIVERED' && !hasRefund;

  return (
    <div className="min-h-screen bg-slate-950 pt-20 pb-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-4 mb-8">
          <Link to="/orders" className="p-2 rounded-xl hover:bg-slate-800 transition-colors">
            <ArrowLeftIcon className="w-5 h-5" />
          </Link>
          <div>
            <h1 className="text-2xl font-bold">Order #{id.slice(0, 8).toUpperCase()}</h1>
            <p className="text-slate-400 text-sm">{format(new Date(order.createdAt), 'dd MMMM yyyy, HH:mm')}</p>
          </div>
          <div className="ml-auto">
            <StatusBadge status={order.status} size="lg" />
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left: items + tracking */}
          <div className="lg:col-span-2 space-y-6">
            {/* Order items */}
            <div className="card">
              <h2 className="text-lg font-semibold mb-4">Items</h2>
              <div className="space-y-4">
                {order.orderItems.map((item) => (
                  <div key={item.id} className="flex gap-4">
                    <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-800 flex-shrink-0">
                      {item.product.images?.[0] ? (
                        <img src={item.product.images[0]} alt={item.product.title} className="w-full h-full object-cover" />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-2xl">📦</div>
                      )}
                    </div>
                    <div className="flex-1">
                      <p className="font-medium text-slate-200">{item.product.title}</p>
                      <p className="text-sm text-slate-400">Qty: {item.quantity} × ₹{Number(item.unitPrice).toLocaleString('en-IN')}</p>
                      <p className="text-sm text-slate-400">Sold by: {item.seller?.name}</p>
                    </div>
                    <div className="text-right">
                      <p className="font-semibold text-brand-400">₹{Number(item.subtotal).toLocaleString('en-IN')}</p>
                    </div>
                  </div>
                ))}
              </div>
              <div className="border-t border-slate-700 mt-4 pt-4 flex justify-between font-bold text-lg">
                <span>Total</span>
                <span className="text-brand-400">₹{Number(order.totalAmount).toLocaleString('en-IN')}</span>
              </div>
            </div>

            {/* Timeline */}
            <div className="card">
              <h2 className="text-lg font-semibold mb-4">Order Timeline</h2>
              <OrderTimeline entries={order.timeline} />
            </div>

            {/* Refund */}
            {canRefund && (
              <button
                onClick={() => { setRefundAmount(Number(order.totalAmount).toString()); setShowRefundModal(true); }}
                className="btn-secondary w-full py-3"
                id="request-refund-btn"
              >
                Request Refund
              </button>
            )}
            {hasRefund && (
              <div className="card bg-amber-500/10 border-amber-500/30">
                <p className="text-amber-400 font-medium">Refund {order.refunds[0].status.toLowerCase()}</p>
                <p className="text-sm text-amber-300/70 mt-1">Amount: ₹{Number(order.refunds[0].amount).toLocaleString('en-IN')}</p>
              </div>
            )}
          </div>

          {/* Right: shipping + summary */}
          <div className="space-y-6">
            <div className="card">
              <h2 className="font-semibold mb-3">Shipping Address</h2>
              <div className="text-sm text-slate-300 space-y-1">
                <p>{order.shippingAddress?.name}</p>
                <p>{order.shippingAddress?.line1}</p>
                <p>{order.shippingAddress?.city}, {order.shippingAddress?.state}</p>
                <p>{order.shippingAddress?.postalCode}</p>
              </div>
            </div>

            {order.transaction && (
              <div className="card">
                <h2 className="font-semibold mb-3">Payment</h2>
                <div className="text-sm space-y-1">
                  <div className="flex justify-between">
                    <span className="text-slate-400">Status</span>
                    <StatusBadge status={order.transaction.status} />
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Amount</span>
                    <span>₹{Number(order.transaction.amount).toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Refund modal */}
      {showRefundModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
          <div className="card max-w-md w-full animate-slide-up">
            <h2 className="text-xl font-bold mb-4">Request Refund</h2>
            <div className="space-y-4">
              <div>
                <label className="label">Reason (min 20 characters)</label>
                <textarea
                  value={refundReason}
                  onChange={(e) => setRefundReason(e.target.value)}
                  className="input resize-none h-24"
                  placeholder="Please explain why you want a refund..."
                  id="refund-reason"
                />
                <p className="text-xs text-slate-500 mt-1">{refundReason.length}/20 min</p>
              </div>
              <div>
                <label className="label">Refund Amount (₹)</label>
                <input
                  type="number"
                  value={refundAmount}
                  onChange={(e) => setRefundAmount(e.target.value)}
                  className="input"
                  id="refund-amount"
                />
              </div>
              <div className="flex gap-3">
                <button onClick={() => setShowRefundModal(false)} className="btn-secondary flex-1">Cancel</button>
                <button
                  onClick={() => requestRefund({ reason: refundReason, amount: parseFloat(refundAmount) })}
                  disabled={refundReason.length < 20 || refundPending}
                  className="btn-primary flex-1"
                  id="submit-refund-btn"
                >
                  {refundPending ? 'Submitting...' : 'Submit Request'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default OrderDetail;
