import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import api from '../../lib/axios';
import StatusBadge from '../../components/tracking/StatusBadge';
import Loader from '../../components/ui/Loader';

const Earnings = () => {
  const [tab, setTab] = useState('transactions');

  const { data: txData, isLoading: txLoading } = useQuery({
    queryKey: ['seller-transactions'],
    queryFn: () => api.get('/orders/seller').then((r) => r.data),
    staleTime: 60_000,
  });

  const { data: analytics } = useQuery({
    queryKey: ['seller-analytics'],
    queryFn: () => api.get('/orders/seller/analytics').then((r) => r.data),
    staleTime: 60_000,
  });

  // Derive transaction data from orders
  const orders = txData?.orders || [];
  const transactions = orders.filter((o) => o.transaction?.status === 'COMPLETED');

  const totalEarned = analytics?.totalRevenue || 0;
  const pending = analytics?.pendingPayout || 0;

  return (
    <div className="min-h-screen bg-slate-950 pt-20 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold mb-8">Earnings & Payouts</h1>

        {/* Summary cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          {[
            { label: 'Lifetime Earnings', value: `₹${Number(totalEarned).toLocaleString('en-IN')}`, icon: '💰' },
            { label: 'Pending Balance', value: `₹${Number(pending).toLocaleString('en-IN')}`, icon: '⏳' },
            { label: 'Commission Paid', value: `₹${(totalEarned * 0.1 / 0.9).toFixed(2)}`, icon: '📊' },
            { label: 'Total Orders', value: analytics?.totalOrders || 0, icon: '📦' },
          ].map((card) => (
            <div key={card.label} className="metric-card">
              <div className="flex items-center justify-between mb-2">
                <span className="text-slate-400 text-sm">{card.label}</span>
                <span className="text-2xl">{card.icon}</span>
              </div>
              <p className="text-2xl font-bold text-slate-100">{card.value}</p>
            </div>
          ))}
        </div>

        {/* Tabs */}
        <div className="flex gap-2 mb-6">
          {['transactions', 'payouts'].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-4 py-2 rounded-xl text-sm font-medium transition-all capitalize ${
                tab === t ? 'bg-brand-600 text-white' : 'bg-slate-800 text-slate-400 hover:bg-slate-700'
              }`}
              id={`tab-${t}`}
            >
              {t}
            </button>
          ))}
        </div>

        {/* Transactions tab */}
        {tab === 'transactions' && (
          txLoading ? <Loader text="Loading..." /> : (
            <div className="card overflow-hidden p-0">
              <table className="w-full text-sm">
                <thead className="bg-slate-800/50">
                  <tr>
                    <th className="text-left p-4 text-slate-400">Date</th>
                    <th className="text-left p-4 text-slate-400">Order ID</th>
                    <th className="text-right p-4 text-slate-400">Gross</th>
                    <th className="text-right p-4 text-slate-400">Commission (10%)</th>
                    <th className="text-right p-4 text-slate-400">Net</th>
                    <th className="text-center p-4 text-slate-400">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.length === 0 && (
                    <tr><td colSpan={6} className="text-center py-12 text-slate-400">No transactions yet</td></tr>
                  )}
                  {orders.map((order) => {
                    const tx = order.transaction;
                    if (!tx) return null;
                    const gross = Number(tx.amount);
                    const commission = Number(tx.platformCommission);
                    const net = Number(tx.sellerAmount);
                    return (
                      <tr key={order.id} className="table-row">
                        <td className="p-4 text-slate-400 text-xs">
                          {format(new Date(tx.createdAt || order.createdAt), 'dd MMM yyyy')}
                        </td>
                        <td className="p-4 font-mono text-xs text-slate-300">
                          #{order.id.slice(0, 8).toUpperCase()}
                        </td>
                        <td className="p-4 text-right text-slate-300">₹{gross.toLocaleString('en-IN')}</td>
                        <td className="p-4 text-right text-red-400">-₹{commission.toFixed(2)}</td>
                        <td className="p-4 text-right font-semibold text-brand-400">₹{net.toFixed(2)}</td>
                        <td className="p-4 text-center"><StatusBadge status={tx.status} /></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )
        )}

        {/* Payouts tab - placeholder, real data needs a /seller/payouts endpoint */}
        {tab === 'payouts' && (
          <div className="card">
            <div className="text-center py-12">
              <p className="text-4xl mb-4">💸</p>
              <p className="text-slate-400">Payouts are processed automatically every 7 days.</p>
              <p className="text-slate-500 text-sm mt-2">They will appear here once processed.</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default Earnings;
