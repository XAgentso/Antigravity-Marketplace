import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import toast from 'react-hot-toast';
import api from '../../lib/axios';
import Loader from '../../components/ui/Loader';

const Vendors = () => {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState('');

  const { data, isLoading } = useQuery({
    queryKey: ['admin-vendors', search],
    queryFn: () => api.get('/admin/vendors', { params: { search: search || undefined } }).then((r) => r.data),
    staleTime: 30_000,
  });

  const { mutate: suspendVendor } = useMutation({
    mutationFn: (id) => api.patch(`/admin/vendors/${id}/suspend`).then((r) => r.data),
    onSuccess: () => {
      toast.success('Seller suspended');
      queryClient.invalidateQueries({ queryKey: ['admin-vendors'] });
    },
    onError: () => toast.error('Failed to suspend seller'),
  });

  const handleSuspend = (vendor) => {
    if (confirm(`Suspend ${vendor.name}? This will also deactivate all their products.`)) {
      suspendVendor(vendor.id);
    }
  };

  return (
    <div className="min-h-screen bg-slate-950 pt-20 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold mb-8">Vendors</h1>

        <div className="mb-6">
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email..."
            className="input max-w-sm"
            id="vendor-search"
          />
        </div>

        {isLoading ? <Loader text="Loading vendors..." /> : (
          <div className="card overflow-hidden p-0">
            <table className="w-full text-sm">
              <thead className="bg-slate-800/50">
                <tr>
                  <th className="text-left p-4 text-slate-400">Seller</th>
                  <th className="text-center p-4 text-slate-400">Stripe</th>
                  <th className="text-right p-4 text-slate-400">Products</th>
                  <th className="text-right p-4 text-slate-400">Revenue</th>
                  <th className="text-right p-4 text-slate-400">Joined</th>
                  <th className="text-center p-4 text-slate-400">Status</th>
                  <th className="text-right p-4 text-slate-400">Action</th>
                </tr>
              </thead>
              <tbody>
                {data?.sellers.length === 0 && (
                  <tr><td colSpan={7} className="text-center py-12 text-slate-400">No sellers found</td></tr>
                )}
                {data?.sellers.map((vendor) => (
                  <tr key={vendor.id} className="table-row">
                    <td className="p-4">
                      <p className="font-medium text-slate-200">{vendor.name}</p>
                      <p className="text-xs text-slate-500">{vendor.email}</p>
                    </td>
                    <td className="p-4 text-center">
                      <span className={`badge ${vendor.stripeOnboarded ? 'bg-green-500/20 text-green-400' : 'bg-slate-700 text-slate-500'}`}>
                        {vendor.stripeOnboarded ? '✓ Setup' : 'Pending'}
                      </span>
                    </td>
                    <td className="p-4 text-right text-slate-300">{vendor._count?.products || 0}</td>
                    <td className="p-4 text-right font-semibold text-brand-400">
                      ₹{Number(vendor.revenue || 0).toLocaleString('en-IN')}
                    </td>
                    <td className="p-4 text-right text-slate-400 text-xs">
                      {format(new Date(vendor.createdAt), 'dd MMM yyyy')}
                    </td>
                    <td className="p-4 text-center">
                      <span className={`badge ${vendor.isActive ? 'bg-green-500/20 text-green-400' : 'bg-red-500/20 text-red-400'}`}>
                        {vendor.isActive ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      {vendor.isActive && (
                        <button
                          onClick={() => handleSuspend(vendor)}
                          className="text-xs text-red-400 hover:text-red-300 hover:bg-red-500/10 px-3 py-1.5 rounded-lg transition-colors"
                          id={`suspend-${vendor.id}`}
                        >
                          Suspend
                        </button>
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

export default Vendors;
