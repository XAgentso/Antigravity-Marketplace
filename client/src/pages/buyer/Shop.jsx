import { useState, useCallback, useEffect } from 'react';
import { useQuery } from '@tanstack/react-query';
import { useDispatch, useSelector } from 'react-redux';
import toast from 'react-hot-toast';
import { Link } from 'react-router-dom';
import { MagnifyingGlassIcon, ShoppingCartIcon, AdjustmentsHorizontalIcon } from '@heroicons/react/24/outline';
import api from '../../lib/axios';
import { addItem } from '../../store/cartSlice';
import { selectCartCount } from '../../store/cartSlice';
import Loader from '../../components/ui/Loader';

const CATEGORIES = ['All', 'Electronics', 'Fashion', 'Food & Beverages', 'Accessories', 'Books', 'Sports', 'Home & Garden'];

const useDebounce = (value, delay) => {
  const [debounced, setDebounced] = useState(value);
  
  useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);

  return debounced;
};

const ProductCard = ({ product }) => {
  const dispatch = useDispatch();

  const handleAddToCart = () => {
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

  return (
    <div className="card-hover group flex flex-col animate-fade-in">
      <Link to={`/products/${product.id}`} className="relative overflow-hidden rounded-xl mb-4 bg-slate-800 aspect-square block">
        {product.images?.[0] ? (
          <img
            src={product.images[0]}
            alt={product.title}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-4xl">📦</div>
        )}
        <div className="absolute top-2 right-2">
          <span className="badge bg-slate-900/80 text-slate-300 backdrop-blur-sm text-xs">
            {product.category}
          </span>
        </div>
      </Link>

      <div className="flex flex-col flex-1 gap-2">
        <p className="text-xs text-slate-500">by {product.seller?.name}</p>
        <Link to={`/products/${product.id}`}>
          <h3 className="font-semibold text-slate-100 line-clamp-2 group-hover:text-brand-400 transition-colors">
            {product.title}
          </h3>
        </Link>
        <div className="mt-auto flex items-center justify-between pt-3">
          <div>
            <span className="text-xl font-bold text-brand-400">
              ₹{Number(product.price).toLocaleString('en-IN')}
            </span>
            {product.stock < 10 && (
              <p className="text-xs text-amber-400 mt-0.5">Only {product.stock} left</p>
            )}
          </div>
          <button
            onClick={handleAddToCart}
            disabled={product.stock === 0}
            className="btn-primary py-2 px-3"
            id={`add-to-cart-${product.id}`}
          >
            <ShoppingCartIcon className="w-4 h-4" />
            {product.stock === 0 ? 'Out of Stock' : 'Add'}
          </button>
        </div>
      </div>
    </div>
  );
};

const Shop = () => {
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState('All');
  const [page, setPage] = useState(1);
  const cartCount = useSelector(selectCartCount);

  const debouncedSearch = useDebounce(search, 300);

  const { data, isLoading, isError } = useQuery({
    queryKey: ['products', debouncedSearch, category, page],
    queryFn: () =>
      api.get('/products', {
        params: {
          search: debouncedSearch || undefined,
          category: category !== 'All' ? category : undefined,
          page,
          limit: 12,
        },
      }).then((r) => r.data),
    staleTime: 60_000,
  });

  return (
    <div className="min-h-screen bg-slate-950 pt-20">
      {/* Hero section */}
      <div className="relative overflow-hidden bg-gradient-to-br from-slate-950 via-brand-950/20 to-slate-950 border-b border-slate-800">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[600px] h-[300px] bg-brand-600/10 rounded-full blur-3xl" />
        </div>
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 relative">
          <h1 className="text-4xl font-bold text-center mb-2">
            Discover <span className="gradient-text">Amazing Products</span>
          </h1>
          <p className="text-slate-400 text-center mb-8">Curated marketplace from independent sellers</p>

          {/* Search */}
          <div className="max-w-2xl mx-auto relative">
            <MagnifyingGlassIcon className="absolute left-4 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400" />
            <input
              value={search}
              onChange={(e) => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search products..."
              className="input pl-12 py-4 text-base"
              id="search-input"
            />
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
        {/* Category filters */}
        <div className="flex items-center gap-2 overflow-x-auto pb-4 scrollbar-hide mb-8">
          <AdjustmentsHorizontalIcon className="w-5 h-5 text-slate-400 flex-shrink-0" />
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => { setCategory(cat); setPage(1); }}
              className={`flex-shrink-0 px-4 py-2 rounded-xl text-sm font-medium transition-all ${
                category === cat
                  ? 'bg-brand-600 text-white'
                  : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-slate-200'
              }`}
              id={`category-${cat.toLowerCase().replace(/\s/g, '-')}`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Results count */}
        {data && (
          <p className="text-sm text-slate-400 mb-6">
            Showing {data.products.length} of {data.pagination.total} products
          </p>
        )}

        {/* Product grid */}
        {isLoading ? (
          <Loader text="Loading products..." />
        ) : isError ? (
          <div className="text-center py-20 text-slate-400">Failed to load products. Please try again.</div>
        ) : data?.products.length === 0 ? (
          <div className="text-center py-20">
            <p className="text-5xl mb-4">🔍</p>
            <p className="text-slate-400">No products found. Try a different search or category.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
            {data?.products.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {/* Pagination */}
        {data?.pagination.pages > 1 && (
          <div className="flex items-center justify-center gap-2 mt-10">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              className="btn-secondary"
            >
              ← Previous
            </button>
            <span className="text-sm text-slate-400">
              Page {page} of {data.pagination.pages}
            </span>
            <button
              onClick={() => setPage((p) => p + 1)}
              disabled={page >= data.pagination.pages}
              className="btn-secondary"
            >
              Next →
            </button>
          </div>
        )}
      </div>

      {/* Floating cart */}
      {cartCount > 0 && (
        <Link
          to="/checkout"
          className="fixed bottom-8 right-8 bg-brand-600 hover:bg-brand-500 text-white rounded-2xl shadow-2xl shadow-brand-600/30 px-6 py-4 flex items-center gap-3 transition-all hover:scale-105 animate-fade-in glow"
        >
          <ShoppingCartIcon className="w-5 h-5" />
          <span className="font-semibold">{cartCount} item{cartCount !== 1 ? 's' : ''} in cart</span>
        </Link>
      )}
    </div>
  );
};

export default Shop;
