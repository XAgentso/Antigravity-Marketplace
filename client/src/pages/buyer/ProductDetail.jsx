import { useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useDispatch } from 'react-redux';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ShoppingCartIcon, 
  ArrowLeftIcon, 
  ShieldCheckIcon, 
  TruckIcon, 
  ArrowPathIcon,
  StarIcon
} from '@heroicons/react/24/outline';
import { StarIcon as StarIconSolid } from '@heroicons/react/24/solid';
import toast from 'react-hot-toast';
import api from '../../lib/axios';
import { addItem } from '../../store/cartSlice';
import Loader from '../../components/ui/Loader';

const ProductDetail = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const [selectedImage, setSelectedImage] = useState(0);

  const { data: product, isLoading, isError } = useQuery({
    queryKey: ['product', id],
    queryFn: () => api.get(`/products/${id}`).then((r) => r.data),
  });

  const handleAddToCart = () => {
    if (!product) return;
    dispatch(addItem({
      productId: product.id,
      title: product.title,
      price: Number(product.price),
      sellerId: product.sellerId,
      sellerStripeAccountId: product.seller?.stripeAccountId,
      image: product.images?.[0],
    }));
    toast.success(`${product.title} added to cart`);
  };

  const handleBuyNow = () => {
    handleAddToCart();
    navigate('/checkout');
  };

  if (isLoading) return <div className="min-h-screen bg-slate-950 flex items-center justify-center"><Loader text="Loading product details..." /></div>;
  if (isError || !product) return (
    <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center text-slate-400">
      <p className="text-6xl mb-4">🔍</p>
      <h2 className="text-2xl font-bold">Product not found</h2>
      <button onClick={() => navigate('/shop')} className="btn-secondary mt-4">Back to Shop</button>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-950 pt-24 pb-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Breadcrumbs / Back button */}
        <button 
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-slate-400 hover:text-white mb-8 transition-colors group"
        >
          <ArrowLeftIcon className="w-4 h-4 group-hover:-translate-x-1 transition-transform" />
          <span>Back</span>
        </button>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-12">
          {/* Left: Image Gallery */}
          <div className="space-y-4">
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative aspect-square rounded-3xl overflow-hidden bg-slate-900 border border-slate-800 glass-morphism shadow-2xl"
            >
              <AnimatePresence mode="wait">
                <motion.img
                  key={selectedImage}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  src={product.images?.[selectedImage] || 'https://via.placeholder.com/600'}
                  alt={product.title}
                  className="w-full h-full object-cover"
                />
              </AnimatePresence>
              
              {product.stock === 0 && (
                <div className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center">
                  <span className="text-2xl font-bold text-white uppercase tracking-widest border-2 border-white px-6 py-2">Out of Stock</span>
                </div>
              )}
            </motion.div>

            {/* Thumbnails */}
            {product.images?.length > 1 && (
              <div className="flex gap-4 overflow-x-auto pb-2 scrollbar-hide">
                {product.images.map((img, idx) => (
                  <button
                    key={idx}
                    onClick={() => setSelectedImage(idx)}
                    className={`relative w-20 h-20 rounded-xl overflow-hidden border-2 transition-all flex-shrink-0 ${
                      selectedImage === idx ? 'border-brand-500 scale-105' : 'border-transparent hover:border-slate-700'
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Product Info */}
          <motion.div 
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ delay: 0.2 }}
            className="flex flex-col"
          >
            <div className="mb-2 flex items-center gap-2">
              <span className="badge bg-brand-500/10 text-brand-400 border border-brand-500/20">
                {product.category}
              </span>
              <div className="flex items-center gap-1 text-amber-400 text-sm font-medium">
                <StarIconSolid className="w-4 h-4" />
                <span>4.8</span>
                <span className="text-slate-500 font-normal">(124 reviews)</span>
              </div>
            </div>

            <h1 className="text-4xl lg:text-5xl font-extrabold text-white mb-4 leading-tight">
              {product.title}
            </h1>

            <div className="flex items-center gap-4 mb-8">
              <div className="w-10 h-10 rounded-full bg-gradient-to-tr from-brand-600 to-indigo-600 flex items-center justify-center font-bold text-white">
                {product.seller?.name?.[0]}
              </div>
              <div>
                <p className="text-xs text-slate-500 uppercase tracking-wider font-semibold">Sold by</p>
                <p className="text-slate-200 font-medium">{product.seller?.name}</p>
              </div>
            </div>

            <p className="text-slate-400 text-lg leading-relaxed mb-8">
              {product.description}
            </p>

            <div className="card p-6 border-slate-800 bg-slate-900/50 backdrop-blur-md mb-8">
              <div className="flex items-baseline gap-3 mb-6">
                <span className="text-4xl font-bold text-white">₹{Number(product.price).toLocaleString('en-IN')}</span>
                <span className="text-slate-500 line-through text-lg">₹{(Number(product.price) * 1.2).toFixed(0)}</span>
              </div>

              <div className="grid grid-cols-2 gap-4 mb-6">
                <button
                  onClick={handleAddToCart}
                  disabled={product.stock === 0}
                  className="btn-secondary py-4 flex items-center justify-center gap-2 font-bold"
                >
                  <ShoppingCartIcon className="w-5 h-5" />
                  Add to Cart
                </button>
                <button
                  onClick={handleBuyNow}
                  disabled={product.stock === 0}
                  className="btn-primary py-4 flex items-center justify-center gap-2 font-bold glow"
                >
                  Buy Now
                </button>
              </div>

              <div className="space-y-3">
                <div className="flex items-center gap-3 text-sm text-slate-400">
                  <ShieldCheckIcon className="w-5 h-5 text-green-500" />
                  <span>Secure payment processed via Stripe</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-400">
                  <TruckIcon className="w-5 h-5 text-brand-400" />
                  <span>Free delivery on orders over ₹2000</span>
                </div>
                <div className="flex items-center gap-3 text-sm text-slate-400">
                  <ArrowPathIcon className="w-5 h-5 text-indigo-400" />
                  <span>7-day replacement guarantee</span>
                </div>
              </div>
            </div>

            {/* Meta info */}
            <div className="grid grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800 text-center">
                <p className="text-xs text-slate-500 mb-1">Availability</p>
                <p className={`font-bold ${product.stock > 10 ? 'text-green-400' : 'text-amber-400'}`}>
                  {product.stock > 0 ? `${product.stock} in stock` : 'Out of Stock'}
                </p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800 text-center">
                <p className="text-xs text-slate-500 mb-1">Shipping</p>
                <p className="text-slate-200 font-bold">2-4 Days</p>
              </div>
              <div className="p-4 rounded-2xl bg-slate-900/40 border border-slate-800 text-center">
                <p className="text-xs text-slate-500 mb-1">Return Policy</p>
                <p className="text-slate-200 font-bold">7 Days</p>
              </div>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
};

export default ProductDetail;
