import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../../lib/axios';
import StatusBadge from '../../components/tracking/StatusBadge';
import OrderTimeline from '../../components/tracking/OrderTimeline';
import Loader from '../../components/ui/Loader';

const NEXT_STATUS = {
  PLACED: { label: 'Confirm Order', next: 'CONFIRMED' },
  CONFIRMED: { label: 'Mark as Packed', next: 'PACKED' },
  PACKED: { label: 'Mark as Shipped', next: 'SHIPPED' },
};

const OrderModal = ({ order, onClose, onUpdate }) => {
  const { mutate: updateStatus, isPending } = useMutation({
    mutationFn: ({ status }) =>
      api.patch(`/orders/${order.id}/status`, { status }).then((r) => r.data),
    onSuccess: () => {
      toast.success('Order status updated');
      onUpdate();
      onClose();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Update failed'),
  });

  const nextStep = NEXT_STATUS[order.status];
  const canCancel = ['PLACED', 'CONFIRMED', 'PACKED'].includes(order.status);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
      <div className="card max-w-2xl w-full my-8 overflow-y-auto max-h-[90vh] animate-slide-up">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h2 className="text-xl font-bold">Order #{order.id.slice(0, 8).toUpperCase()}</h2>
            <p className="text-slate-400 text-sm">{order.buyer?.name} · {format(new Date(order.createdAt), 'dd MMM yyyy')}</p>
          </div>
          <div className="flex items-center gap-3">
            <StatusBadge status={order.status} />
            <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-lg">✕</button>
          </div>
        </div>

        {/* Items */}
        <div className="space-y-3 mb-6">
          {order.orderItems?.map((item) => (
            <div key={item.id} className="flex items-center gap-3 p-3 bg-slate-800/50 rounded-xl">
              <div className="w-12 h-12 rounded-lg overflow-hidden bg-slate-700 flex-shrink-0">
                {item.product?.images?.[0] ? (
                  <img src={item.product.images[0]} alt={item.product.title} className="w-full h-full object-cover" />
                ) : <div className="w-full h-full flex items-center justify-center">📦</div>}
              </div>
              <div className="flex-1">
                <p className="font-medium text-slate-200">{item.product?.title}</p>
                <p className="text-sm text-slate-400">Qty: {item.quantity}</p>
              </div>
              <p className="font-semibold text-brand-400">₹{Number(item.subtotal).toLocaleString('en-IN')}</p>
            </div>
          ))}
          <div className="flex justify-between font-bold text-lg pt-2 border-t border-slate-700">
            <span>Total</span>
            <span className="text-brand-400">₹{Number(order.totalAmount).toLocaleString('en-IN')}</span>
          </div>
        </div>

        {/* Timeline */}
        {order.timeline?.length > 0 && (
          <div className="mb-6">
            <h3 className="font-semibold mb-3">Timeline</h3>
            <OrderTimeline entries={order.timeline} />
          </div>
        )}

        {/* Actions */}
        <div className="flex gap-3">
          {nextStep && (
            <button
              onClick={() => updateStatus({ status: nextStep.next })}
              disabled={isPending}
              className="btn-primary flex-1"
              id={`order-advance-${order.id}`}
            >
              {isPending ? 'Updating...' : nextStep.label}
            </button>
          )}
          {canCancel && (
            <button
              onClick={() => updateStatus({ status: 'CANCELLED' })}
              disabled={isPending}
              className="btn-danger"
            >
              Cancel
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

const SellerOrders = () => {
  const queryClient = useQueryClient();
  const [selectedOrder, setSelectedOrder] = useState(null);

  const { data, isLoading } = useQuery({
    queryKey: ['seller-orders'],
    queryFn: () => api.get('/orders/seller').then((r) => r.data),
    staleTime: 30_000,
  });

  return (
    <div className="min-h-screen bg-slate-950 pt-20 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold mb-8">Incoming Orders</h1>

        {isLoading ? <Loader text="Loading orders..." /> : (
          <div className="card overflow-hidden p-0">
            <table className="w-full text-sm">
              <thead className="bg-slate-800/50">
                <tr>
                  <th className="text-left p-4 text-slate-400 font-medium">Order</th>
                  <th className="text-left p-4 text-slate-400 font-medium">Buyer</th>
                  <th className="text-left p-4 text-slate-400 font-medium">Items</th>
                  <th className="text-right p-4 text-slate-400 font-medium">Total</th>
                  <th className="text-center p-4 text-slate-400 font-medium">Status</th>
                  <th className="text-right p-4 text-slate-400 font-medium">Date</th>
                </tr>
              </thead>
              <tbody>
                {data?.orders.length === 0 && (
                  <tr><td colSpan={6} className="text-center py-12 text-slate-400">No orders yet</td></tr>
                )}
                {data?.orders.map((order) => (
                  <tr
                    key={order.id}
                    className="table-row cursor-pointer"
                    onClick={() => setSelectedOrder(order)}
                    id={`seller-order-${order.id}`}
                  >
                    <td className="p-4 font-mono text-xs text-slate-300">#{order.id.slice(0, 8).toUpperCase()}</td>
                    <td className="p-4 text-slate-300">{order.buyer?.name}</td>
                    <td className="p-4 text-slate-400 text-xs">{order.orderItems?.length} item(s)</td>
                    <td className="p-4 text-right font-semibold text-brand-400">
                      ₹{Number(order.totalAmount).toLocaleString('en-IN')}
                    </td>
                    <td className="p-4 text-center"><StatusBadge status={order.status} /></td>
                    <td className="p-4 text-right text-slate-400 text-xs">
                      {format(new Date(order.createdAt), 'dd MMM yyyy')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {selectedOrder && (
        <OrderModal
          order={selectedOrder}
          onClose={() => setSelectedOrder(null)}
          onUpdate={() => {
            queryClient.invalidateQueries({ queryKey: ['seller-orders'] });
            setSelectedOrder(null);
          }}
        />
      )}
    </div>
  );
};

export default SellerOrders;
