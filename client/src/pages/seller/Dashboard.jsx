import { useEffect } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { format, subDays } from 'date-fns';
import toast from 'react-hot-toast';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';
import { Link } from 'react-router-dom';
import { ArrowTopRightOnSquareIcon, BoltIcon } from '@heroicons/react/24/outline';
import api from '../../lib/axios';
import { useAuth } from '../../hooks/useAuth';
import { useSocket } from '../../hooks/useSocket';
import Loader from '../../components/ui/Loader';

const MetricCard = ({ label, value, sub, icon }) => (
  <div className="metric-card">
    <div className="flex items-center justify-between mb-3">
      <span className="text-slate-400 text-sm font-medium">{label}</span>
      <span className="text-2xl">{icon}</span>
    </div>
    <p className="text-3xl font-bold text-slate-100">{value}</p>
    {sub && <p className="text-xs text-slate-500 mt-1">{sub}</p>}
  </div>
);

const CustomTooltip = ({ active, payload, label }) => {
  if (active && payload?.length) {
    return (
      <div className="glass rounded-xl px-4 py-3 shadow-xl text-sm">
        <p className="text-slate-400">{label}</p>
        <p className="font-bold text-brand-400">₹{payload[0].value.toFixed(2)}</p>
      </div>
    );
  }
  return null;
};

const Dashboard = () => {
  const { user, updateUser } = useAuth();
  const queryClient = useQueryClient();
  const { on, off } = useSocket();

  const { data: analytics, isLoading } = useQuery({
    queryKey: ['seller-analytics'],
    queryFn: () => api.get('/orders/seller/analytics').then((r) => r.data),
    staleTime: 60_000,
  });

  const { data: onboardStatus } = useQuery({
    queryKey: ['onboard-status'],
    queryFn: () => api.get('/stripe/onboard-status').then((r) => r.data),
    enabled: !user?.stripeOnboarded,
    onSuccess: (data) => {
      if (data.onboarded && !user?.stripeOnboarded) {
        updateUser && updateUser({ stripeOnboarded: true });
      }
    },
  });

  const { data: onboardLink } = useQuery({
    queryKey: ['onboard-link'],
    queryFn: () => api.get('/stripe/onboard-link').then((r) => r.data),
    enabled: !user?.stripeOnboarded,
  });

  // Real-time new orders
  useEffect(() => {
    const handler = (data) => {
      toast.success(`🎉 New order received! ₹${Number(data.totalAmount).toLocaleString('en-IN')}`, {
        duration: 6000,
      });
      queryClient.invalidateQueries({ queryKey: ['seller-analytics'] });
      queryClient.invalidateQueries({ queryKey: ['seller-orders'] });
    };
    on('order:new', handler);
    return () => off('order:new', handler);
  }, []);

  const chartData = analytics?.chart?.map((d) => ({
    date: format(new Date(d.date), 'dd MMM'),
    revenue: d.revenue,
  })) || [];

  return (
    <div className="min-h-screen bg-slate-950 pt-20 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Stripe onboarding banner */}
        {!user?.stripeOnboarded && (
          <div className="mb-6 p-4 rounded-2xl bg-gradient-to-r from-amber-500/20 to-orange-500/20 border border-amber-500/30 flex items-center justify-between gap-4">
            <div>
              <p className="font-semibold text-amber-300">⚡ Complete your payment setup</p>
              <p className="text-sm text-amber-300/70 mt-0.5">
                Set up Stripe to receive payouts from your sales
              </p>
            </div>
            <a
              href={onboardLink?.url || '#'}
              target="_blank"
              rel="noopener noreferrer"
              className="flex-shrink-0 btn-primary bg-amber-500 hover:bg-amber-400"
              id="complete-stripe-setup-btn"
            >
              Complete Setup <ArrowTopRightOnSquareIcon className="w-4 h-4" />
            </a>
          </div>
        )}

        <div className="flex items-center gap-3 mb-8">
          <div className="w-10 h-10 rounded-xl bg-brand-600/20 flex items-center justify-center">
            <BoltIcon className="w-5 h-5 text-brand-400" />
          </div>
          <div>
            <h1 className="text-3xl font-bold">Dashboard</h1>
            <p className="text-slate-400 text-sm">Welcome back, {user?.name}!</p>
          </div>
        </div>

        {isLoading ? (
          <Loader text="Loading analytics..." />
        ) : (
          <>
            {/* Metric cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
              <MetricCard
                label="Total Revenue"
                value={`₹${Number(analytics?.totalRevenue || 0).toLocaleString('en-IN')}`}
                icon="💰"
                sub="After platform commission"
              />
              <MetricCard
                label="Pending Payout"
                value={`₹${Number(analytics?.pendingPayout || 0).toLocaleString('en-IN')}`}
                icon="⏳"
                sub="Processes automatically"
              />
              <MetricCard
                label="Active Listings"
                value={analytics?.activeListings || 0}
                icon="🏪"
                sub="Products available"
              />
              <MetricCard
                label="Total Orders"
                value={analytics?.totalOrders || 0}
                icon="📦"
                sub="All time"
              />
            </div>

            {/* Revenue chart */}
            <div className="card mb-8">
              <h2 className="text-lg font-semibold mb-6">Revenue — Last 14 Days</h2>
              {chartData.length === 0 ? (
                <div className="text-center py-12 text-slate-500">No revenue data yet</div>
              ) : (
                <ResponsiveContainer width="100%" height={240}>
                  <BarChart data={chartData}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#1e293b" />
                    <XAxis
                      dataKey="date"
                      tick={{ fill: '#64748b', fontSize: 12 }}
                      axisLine={{ stroke: '#1e293b' }}
                    />
                    <YAxis
                      tick={{ fill: '#64748b', fontSize: 12 }}
                      axisLine={{ stroke: '#1e293b' }}
                      tickFormatter={(v) => `₹${v}`}
                    />
                    <Tooltip content={<CustomTooltip />} />
                    <Bar dataKey="revenue" fill="#6366f1" radius={[4, 4, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              )}
            </div>

            {/* Quick links */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {[
                { to: '/seller/products', label: 'Manage Products', icon: '🏪' },
                { to: '/seller/orders', label: 'View Orders', icon: '📦' },
                { to: '/seller/earnings', label: 'Earnings & Payouts', icon: '💰' },
              ].map((link) => (
                <Link key={link.to} to={link.to} className="card-hover flex items-center gap-3">
                  <span className="text-2xl">{link.icon}</span>
                  <span className="font-medium text-slate-200">{link.label}</span>
                  <ArrowTopRightOnSquareIcon className="w-4 h-4 text-slate-500 ml-auto" />
                </Link>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
};

export default Dashboard;
