import { useState } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useDropzone } from 'react-dropzone';
import toast from 'react-hot-toast';
import { PlusIcon, PencilIcon, TrashIcon, CloudArrowUpIcon } from '@heroicons/react/24/outline';
import api from '../../lib/axios';
import StatusBadge from '../../components/tracking/StatusBadge';
import Loader from '../../components/ui/Loader';

const productSchema = z.object({
  title: z.string().min(3),
  description: z.string().min(10),
  price: z.coerce.number().positive(),
  stock: z.coerce.number().int().nonnegative(),
  category: z.string().min(2),
});

const CATEGORIES = ['Electronics', 'Fashion', 'Food & Beverages', 'Accessories', 'Books', 'Sports', 'Home & Garden'];

const ProductModal = ({ product, onClose, onSuccess }) => {
  const [uploadedFiles, setUploadedFiles] = useState([]);
  const isEditing = !!product;

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(productSchema),
    defaultValues: product || {},
  });

  const { getRootProps, getInputProps, isDragActive } = useDropzone({
    accept: { 'image/*': ['.jpg', '.jpeg', '.png', '.webp'] },
    maxFiles: 5,
    onDrop: (files) => setUploadedFiles(files),
  });

  const { mutate, isPending } = useMutation({
    mutationFn: async (data) => {
      const formData = new FormData();
      Object.entries(data).forEach(([k, v]) => formData.append(k, v));
      uploadedFiles.forEach((f) => formData.append('images', f));

      if (isEditing) {
        return api.put(`/products/${product.id}`, formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
      }
      return api.post('/products', formData, { headers: { 'Content-Type': 'multipart/form-data' } }).then((r) => r.data);
    },
    onSuccess: () => {
      toast.success(isEditing ? 'Product updated!' : 'Product created!');
      onSuccess();
      onClose();
    },
    onError: (err) => toast.error(err.response?.data?.message || 'Failed to save product'),
  });

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm overflow-y-auto">
      <div className="card max-w-lg w-full my-8 animate-slide-up">
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-xl font-bold">{isEditing ? 'Edit Product' : 'Add Product'}</h2>
          <button onClick={onClose} className="p-2 hover:bg-slate-800 rounded-lg">✕</button>
        </div>

        <form onSubmit={handleSubmit(mutate)} className="space-y-4" id="product-form">
          <div>
            <label className="label">Title</label>
            <input {...register('title')} className="input" placeholder="Product title" />
            {errors.title && <p className="text-red-400 text-xs mt-1">{errors.title.message}</p>}
          </div>
          <div>
            <label className="label">Description</label>
            <textarea {...register('description')} className="input resize-none h-20" placeholder="Product description" />
            {errors.description && <p className="text-red-400 text-xs mt-1">{errors.description.message}</p>}
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="label">Price (₹)</label>
              <input {...register('price')} type="number" step="0.01" className="input" placeholder="999.00" />
              {errors.price && <p className="text-red-400 text-xs mt-1">{errors.price.message}</p>}
            </div>
            <div>
              <label className="label">Stock</label>
              <input {...register('stock')} type="number" className="input" placeholder="100" />
              {errors.stock && <p className="text-red-400 text-xs mt-1">{errors.stock.message}</p>}
            </div>
          </div>
          <div>
            <label className="label">Category</label>
            <select {...register('category')} className="input">
              <option value="">Select category</option>
              {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
            {errors.category && <p className="text-red-400 text-xs mt-1">{errors.category.message}</p>}
          </div>

          {/* Image dropzone */}
          <div>
            <label className="label">Images</label>
            <div
              {...getRootProps()}
              className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
                isDragActive ? 'border-brand-500 bg-brand-500/10' : 'border-slate-700 hover:border-slate-500'
              }`}
              id="image-dropzone"
            >
              <input {...getInputProps()} />
              <CloudArrowUpIcon className="w-8 h-8 text-slate-500 mx-auto mb-2" />
              {uploadedFiles.length > 0 ? (
                <p className="text-sm text-brand-400">{uploadedFiles.length} file(s) selected</p>
              ) : (
                <p className="text-sm text-slate-400">Drop images here, or click to select</p>
              )}
              <p className="text-xs text-slate-600 mt-1">Max 5 files, JPG/PNG/WebP, 5MB each</p>
            </div>
          </div>

          <div className="flex gap-3 pt-2">
            <button type="button" onClick={onClose} className="btn-secondary flex-1">Cancel</button>
            <button type="submit" disabled={isPending} className="btn-primary flex-1">
              {isPending ? 'Saving...' : (isEditing ? 'Update Product' : 'Create Product')}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

const Products = () => {
  const queryClient = useQueryClient();
  const [modal, setModal] = useState(null); // null | 'create' | product object

  const { data: products, isLoading } = useQuery({
    queryKey: ['seller-products'],
    queryFn: () => api.get('/products/seller/list').then((r) => r.data),
    staleTime: 30_000,
  });

  const { mutate: deleteProduct } = useMutation({
    mutationFn: (id) => api.delete(`/products/${id}`).then((r) => r.data),
    onSuccess: () => {
      toast.success('Product removed');
      queryClient.invalidateQueries({ queryKey: ['seller-products'] });
    },
    onError: () => toast.error('Failed to remove product'),
  });

  const { mutate: toggleActive } = useMutation({
    mutationFn: ({ id, isActive }) => api.put(`/products/${id}`, { isActive }).then((r) => r.data),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['seller-products'] });
    },
  });

  const handleDelete = (product) => {
    if (confirm(`Delete "${product.title}"?`)) deleteProduct(product.id);
  };

  return (
    <div className="min-h-screen bg-slate-950 pt-20 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold">Products</h1>
            <p className="text-slate-400 text-sm">Manage your listings</p>
          </div>
          <button onClick={() => setModal('create')} className="btn-primary" id="add-product-btn">
            <PlusIcon className="w-4 h-4" /> Add Product
          </button>
        </div>

        {isLoading ? <Loader text="Loading products..." /> : (
          <div className="card overflow-hidden p-0">
            <table className="w-full text-sm">
              <thead className="bg-slate-800/50">
                <tr>
                  <th className="text-left p-4 text-slate-400 font-medium">Product</th>
                  <th className="text-right p-4 text-slate-400 font-medium">Price</th>
                  <th className="text-right p-4 text-slate-400 font-medium">Stock</th>
                  <th className="text-right p-4 text-slate-400 font-medium">Orders</th>
                  <th className="text-center p-4 text-slate-400 font-medium">Status</th>
                  <th className="text-right p-4 text-slate-400 font-medium">Actions</th>
                </tr>
              </thead>
              <tbody>
                {products?.length === 0 && (
                  <tr>
                    <td colSpan={6} className="text-center py-12 text-slate-400">
                      No products yet. Create your first listing!
                    </td>
                  </tr>
                )}
                {products?.map((product) => (
                  <tr key={product.id} className="table-row">
                    <td className="p-4">
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-lg overflow-hidden bg-slate-800 flex-shrink-0">
                          {product.images?.[0] ? (
                            <img src={product.images[0]} alt={product.title} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-lg">📦</div>
                          )}
                        </div>
                        <div>
                          <p className="font-medium text-slate-200">{product.title}</p>
                          <p className="text-xs text-slate-500">{product.category}</p>
                        </div>
                      </div>
                    </td>
                    <td className="p-4 text-right font-medium text-brand-400">
                      ₹{Number(product.price).toLocaleString('en-IN')}
                    </td>
                    <td className="p-4 text-right">
                      <span className={product.stock < 5 ? 'text-red-400' : 'text-slate-300'}>
                        {product.stock}
                      </span>
                    </td>
                    <td className="p-4 text-right text-slate-300">{product._count?.orderItems || 0}</td>
                    <td className="p-4 text-center">
                      <button
                        onClick={() => toggleActive({ id: product.id, isActive: !product.isActive })}
                        className={`badge cursor-pointer transition-colors ${
                          product.isActive
                            ? 'bg-green-500/20 text-green-400'
                            : 'bg-slate-700 text-slate-500'
                        }`}
                      >
                        {product.isActive ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="p-4">
                      <div className="flex items-center justify-end gap-2">
                        <button
                          onClick={() => setModal(product)}
                          className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-brand-400 transition-colors"
                          id={`edit-product-${product.id}`}
                        >
                          <PencilIcon className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(product)}
                          className="p-2 hover:bg-slate-800 rounded-lg text-slate-400 hover:text-red-400 transition-colors"
                          id={`delete-product-${product.id}`}
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {modal && (
        <ProductModal
          product={modal === 'create' ? null : modal}
          onClose={() => setModal(null)}
          onSuccess={() => queryClient.invalidateQueries({ queryKey: ['seller-products'] })}
        />
      )}
    </div>
  );
};

export default Products;
