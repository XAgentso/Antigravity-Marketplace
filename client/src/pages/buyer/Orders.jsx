import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { format } from 'date-fns';
import { ArrowRightIcon, PackageIcon } from '@heroicons/react/24/outline';
import api from '../../lib/axios';
import StatusBadge from '../../components/tracking/StatusBadge';
import Loader from '../../components/ui/Loader';

const Orders = () => {
  const { data, isLoading, isError } = useQuery({
    queryKey: ['buyer-orders'],
    queryFn: () => api.get('/orders/buyer').then((r) => r.data),
    staleTime: 30_000,
  });

  return (
    <div className="min-h-screen bg-slate-950 pt-20 pb-12">
      <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-brand-600/20 flex items-center justify-center">
            <span className="text-xl">📦</span>
          </div>
          <div>
            <h1 className="text-3xl font-bold">My Orders</h1>
            <p className="text-slate-400 text-sm">Track all your purchases</p>
          </div>
        </div>

        {isLoading ? (
          <Loader text="Loading orders..." />
        ) : isError ? (
          <div className="card text-center py-12 text-slate-400">Failed to load orders.</div>
        ) : data?.orders.length === 0 ? (
          <div className="card text-center py-16">
            <p className="text-5xl mb-4">🛍️</p>
            <h3 className="text-xl font-semibold text-slate-300 mb-2">No orders yet</h3>
            <p className="text-slate-400 mb-6">Start shopping to see your orders here</p>
            <Link to="/shop" className="btn-primary">Browse Products</Link>
          </div>
        ) : (
          <div className="space-y-4">
            {data?.orders.map((order) => (
              <Link
                key={order.id}
                to={`/orders/${order.id}`}
                className="card-hover block group"
                id={`order-${order.id}`}
              >
                <div className="flex items-start justify-between gap-4">
                  <div className="flex items-start gap-3 flex-1 min-w-0">
                    {/* Thumbnail grid */}
                    <div className="flex -space-x-2">
                      {order.orderItems.slice(0, 3).map((item, i) => (
                        <div
                          key={i}
                          className="w-12 h-12 rounded-xl overflow-hidden bg-slate-800 border-2 border-slate-900 flex-shrink-0"
                        >
                          {item.product.images?.[0] ? (
                            <img
                              src={item.product.images[0]}
                              alt={item.product.title}
                              className="w-full h-full object-cover"
                            />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-lg">📦</div>
                          )}
                        </div>
                      ))}
                    </div>
                    <div className="min-w-0">
                      <p className="font-semibold text-slate-200 truncate">
                        {order.orderItems.map((i) => i.product.title).join(', ')}
                      </p>
                      <p className="text-sm text-slate-500 mt-0.5">
                        {format(new Date(order.createdAt), 'dd MMM yyyy')} · {order.orderItems.length} item{order.orderItems.length !== 1 ? 's' : ''}
                      </p>
                    </div>
                  </div>
                  <div className="flex flex-col items-end gap-2 flex-shrink-0">
                    <StatusBadge status={order.status} />
                    <span className="text-lg font-bold text-brand-400">
                      ₹{Number(order.totalAmount).toLocaleString('en-IN')}
                    </span>
                    <span className="flex items-center gap-1 text-xs text-slate-500 group-hover:text-brand-400 transition-colors">
                      Track order <ArrowRightIcon className="w-3 h-3" />
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default Orders;
