import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { Provider } from 'react-redux';
import { Toaster } from 'react-hot-toast';
import { store } from './store/store';
import { useAuth } from './hooks/useAuth';

// Pages
import Login from './pages/auth/Login';
import Register from './pages/auth/Register';
import Shop from './pages/buyer/Shop';
import Checkout from './pages/buyer/Checkout';
import Orders from './pages/buyer/Orders';
import OrderDetail from './pages/buyer/OrderDetail';
import ProductDetail from './pages/buyer/ProductDetail';
import Dashboard from './pages/seller/Dashboard';
import Products from './pages/seller/Products';
import SellerOrders from './pages/seller/SellerOrders';
import Earnings from './pages/seller/Earnings';
import Overview from './pages/admin/Overview';
import Vendors from './pages/admin/Vendors';
import Refunds from './pages/admin/Refunds';

// Components
import Navbar from './components/ui/Navbar';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: 1,
      refetchOnWindowFocus: false,
    },
  },
});

// Protected route: must be authenticated
const ProtectedRoute = ({ allowedRoles }) => {
  const { isAuthenticated, user } = useAuth();
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  if (allowedRoles && !allowedRoles.includes(user?.role)) {
    return <Navigate to="/" replace />;
  }
  return (
    <>
      <Navbar />
      <Outlet />
    </>
  );
};

// Public route: redirect if already logged in
const PublicRoute = () => {
  const { isAuthenticated, user } = useAuth();
  if (isAuthenticated) {
    if (user?.role === 'SELLER') return <Navigate to="/seller/dashboard" replace />;
    if (user?.role === 'ADMIN') return <Navigate to="/admin" replace />;
    return <Navigate to="/shop" replace />;
  }
  return <Outlet />;
};

const AppRoutes = () => (
  <Routes>
    {/* Public */}
    <Route element={<PublicRoute />}>
      <Route path="/login" element={<Login />} />
      <Route path="/register" element={<Register />} />
    </Route>

    {/* Root redirect */}
    <Route path="/" element={<Navigate to="/shop" replace />} />

    {/* Buyer routes */}
    <Route element={<ProtectedRoute allowedRoles={['BUYER']} />}>
      <Route path="/shop" element={<Shop />} />
      <Route path="/checkout" element={<Checkout />} />
      <Route path="/orders" element={<Orders />} />
      <Route path="/orders/:id" element={<OrderDetail />} />
      <Route path="/products/:id" element={<ProductDetail />} />
    </Route>

    {/* Seller routes */}
    <Route element={<ProtectedRoute allowedRoles={['SELLER']} />}>
      <Route path="/seller/dashboard" element={<Dashboard />} />
      <Route path="/seller/products" element={<Products />} />
      <Route path="/seller/orders" element={<SellerOrders />} />
      <Route path="/seller/earnings" element={<Earnings />} />
    </Route>

    {/* Admin routes */}
    <Route element={<ProtectedRoute allowedRoles={['ADMIN']} />}>
      <Route path="/admin" element={<Overview />} />
      <Route path="/admin/vendors" element={<Vendors />} />
      <Route path="/admin/refunds" element={<Refunds />} />
    </Route>

    {/* 404 */}
    <Route path="*" element={
      <div className="min-h-screen bg-slate-950 flex flex-col items-center justify-center">
        <p className="text-8xl mb-4">🚀</p>
        <h1 className="text-4xl font-bold gradient-text mb-2">404</h1>
        <p className="text-slate-400 mb-6">Page not found</p>
        <a href="/" className="btn-primary">Go Home</a>
      </div>
    } />
  </Routes>
);

const App = () => (
  <Provider store={store}>
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AppRoutes />
        <Toaster
          position="top-right"
          toastOptions={{
            style: {
              background: '#1e293b',
              color: '#f1f5f9',
              border: '1px solid #334155',
              borderRadius: '12px',
            },
            success: { iconTheme: { primary: '#10b981', secondary: '#f1f5f9' } },
            error: { iconTheme: { primary: '#ef4444', secondary: '#f1f5f9' } },
          }}
        />
      </BrowserRouter>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  </Provider>
);

export default App;
