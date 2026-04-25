import { useQuery } from '@tanstack/react-query';
import { format } from 'date-fns';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import api from '../../lib/axios';
import Loader from '../../components/ui/Loader';

const Overview = () => {
  const { data, isLoading } = useQuery({
    queryKey: ['admin-stats'],
    queryFn: () => api.get('/admin/stats').then((r) => r.data),
    staleTime: 60_000,
  });

  const chartData = data?.dailyGmv?.map((d) => ({
    date: format(new Date(d.date), 'dd MMM'),
    amount: d.amount,
  })) || [];

  const metrics = data ? [
    { label: 'Total GMV', value: `₹${Number(data.gmv).toLocaleString('en-IN')}`, icon: '💰', sub: 'Gross Merchandise Value' },
    { label: 'Commission Earned', value: `₹${Number(data.commission).toLocaleString('en-IN')}`, icon: '📊', sub: '10% platform fee' },
    { label: 'Total Orders', value: data.totalOrders, icon: '📦', sub: 'All time' },
    { label: 'Refund Rate', value: `${data.refundRate}%`, icon: '↩️', sub: 'Refunded / Completed' },
  ] : [];

  return (
    <div className="min-h-screen bg-slate-950 pt-20 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center gap-3 mb-8">
          <span className="text-3xl">🛡️</span>
          <div>
            <h1 className="text-3xl font-bold">Admin Overview</h1>
            <p className="text-slate-400 text-sm">Platform health at a glance</p>
          </div>
        </div>

        {isLoading ? <Loader text="Loading stats..." /> : (
          <>
            {/* Metric cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              {metrics.map((m) => (
                <div key={m.label} className="metric-card">
                  <div className="flex items-center justify-between mb-2">
                    <span className="text-slate-400 text-sm">{m.label}</span>
                    <span className="text-2xl">{m.icon}</span>
                  </div>
                  <p className="text-3xl font-bold text-slate-100">{m.value}</p>
                  <p className="text-xs text-slate-500 mt-1">{m.sub}</p>
                </div>
              ))}
            </div>

            {/* GMV Chart */}
            <div className="card mb-8">
              <h2 className="text-lg font-semibold mb-6">Daily GMV — Last 30 Days</h2>
              <ResponsiveContainer width="100%" height={240}>
                <LineChart data={chartData}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                  <XAxis dataKey="date" tick={{ fill: '#64748b', fontSize: 11 }} axisLine={{ stroke: '#1e293b' }} />
                  <YAxis tick={{ fill: '#64748b', fontSize: 11 }} axisLine={{ stroke: '#1e293b' }} tickFormatter={(v) => `₹${v}`} />
                  <Tooltip
                    contentStyle={{ background: 'rgba(15,23,42,0.9)', border: '1px solid #334155', borderRadius: 12 }}
                    labelStyle={{ color: '#94a3b8' }}
                    formatter={(v) => [`₹${v.toFixed(2)}`, 'GMV']}
                  />
                  <Line type="monotone" dataKey="amount" stroke="#6366f1" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>

            {/* Top sellers */}
            <div className="card">
              <h2 className="text-lg font-semibold mb-4">Top 5 Sellers</h2>
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-800">
                    <th className="text-left pb-3 text-slate-400">#</th>
                    <th className="text-left pb-3 text-slate-400">Seller</th>
                    <th className="text-right pb-3 text-slate-400">Revenue</th>
                    <th className="text-right pb-3 text-slate-400">Orders</th>
                  </tr>
                </thead>
                <tbody>
                  {data?.topSellers.map((s, i) => (
                    <tr key={s.sellerId} className="table-row">
                      <td className="py-3 text-slate-500">{i + 1}</td>
                      <td className="py-3">
                        <p className="font-medium text-slate-200">{s.seller?.name || 'Unknown'}</p>
                        <p className="text-xs text-slate-500">{s.seller?.email}</p>
                      </td>
                      <td className="py-3 text-right font-semibold text-brand-400">
                        ₹{Number(s._sum.subtotal).toLocaleString('en-IN')}
                      </td>
                      <td className="py-3 text-right text-slate-300">{s._count.orderId}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Overview;
