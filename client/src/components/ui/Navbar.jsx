import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useDispatch } from 'react-redux';
import { ShoppingCartIcon, Bars3Icon, XMarkIcon, BoltIcon } from '@heroicons/react/24/outline';
import { useAuth } from '../../hooks/useAuth';
import { selectCartCount } from '../../store/cartSlice';
import { useSelector } from 'react-redux';

const roleBadgeColors = {
  BUYER: 'bg-emerald-500/20 text-emerald-400',
  SELLER: 'bg-purple-500/20 text-purple-400',
  ADMIN: 'bg-red-500/20 text-red-400',
};

const Navbar = () => {
  const { user, isAuthenticated, signOut, isRole } = useAuth();
  const cartCount = useSelector(selectCartCount);
  const location = useLocation();
  const [menuOpen, setMenuOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const handler = () => setScrolled(window.scrollY > 10);
    window.addEventListener('scroll', handler);
    return () => window.removeEventListener('scroll', handler);
  }, []);

  const navLinks = isAuthenticated
    ? isRole('BUYER')
      ? [
          { to: '/shop', label: 'Shop' },
          { to: '/orders', label: 'My Orders' },
        ]
      : isRole('SELLER')
      ? [
          { to: '/seller/dashboard', label: 'Dashboard' },
          { to: '/seller/products', label: 'Products' },
          { to: '/seller/orders', label: 'Orders' },
          { to: '/seller/earnings', label: 'Earnings' },
        ]
      : [
          { to: '/admin', label: 'Overview' },
          { to: '/admin/vendors', label: 'Vendors' },
          { to: '/admin/refunds', label: 'Refunds' },
        ]
    : [
        { to: '/login', label: 'Sign In' },
        { to: '/register', label: 'Sign Up' },
      ];

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        scrolled ? 'glass shadow-xl shadow-slate-950/50' : 'bg-transparent'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 group">
            <div className="w-8 h-8 rounded-lg bg-brand-600 flex items-center justify-center group-hover:bg-brand-500 transition-colors">
              <BoltIcon className="w-5 h-5 text-white" />
            </div>
            <span className="text-lg font-bold gradient-text hidden sm:block">Antigravity</span>
          </Link>

          {/* Desktop Nav */}
          <div className="hidden md:flex items-center gap-1">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                  location.pathname === link.to
                    ? 'bg-brand-600/20 text-brand-400'
                    : 'text-slate-400 hover:text-slate-100 hover:bg-slate-800'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>

          {/* Right side */}
          <div className="flex items-center gap-3">
            {isAuthenticated && isRole('BUYER') && (
              <Link to="/checkout" className="relative p-2 rounded-lg hover:bg-slate-800 transition-colors">
                <ShoppingCartIcon className="w-5 h-5 text-slate-300" />
                {cartCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-5 h-5 bg-brand-600 text-white text-xs rounded-full flex items-center justify-center font-bold">
                    {cartCount > 9 ? '9+' : cartCount}
                  </span>
                )}
              </Link>
            )}

            {isAuthenticated ? (
              <div className="flex items-center gap-2">
                <div className="hidden sm:flex items-center gap-2 px-3 py-1.5 rounded-xl bg-slate-800 border border-slate-700">
                  <span className="text-sm font-medium text-slate-200">{user?.name}</span>
                  <span className={`badge text-xs ${roleBadgeColors[user?.role]}`}>
                    {user?.role}
                  </span>
                </div>
                <button
                  onClick={signOut}
                  className="text-sm text-slate-400 hover:text-red-400 transition-colors px-2 py-1"
                >
                  Logout
                </button>
              </div>
            ) : null}

            {/* Mobile burger */}
            <button
              onClick={() => setMenuOpen(!menuOpen)}
              className="md:hidden p-2 rounded-lg hover:bg-slate-800 transition-colors"
            >
              {menuOpen ? (
                <XMarkIcon className="w-5 h-5" />
              ) : (
                <Bars3Icon className="w-5 h-5" />
              )}
            </button>
          </div>
        </div>

        {/* Mobile menu */}
        {menuOpen && (
          <div className="md:hidden pb-4 border-t border-slate-800 mt-2 pt-4 animate-fade-in">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setMenuOpen(false)}
                className="block px-3 py-2.5 rounded-lg text-sm font-medium text-slate-300 hover:bg-slate-800 hover:text-slate-100 transition-colors mb-1"
              >
                {link.label}
              </Link>
            ))}
            {isAuthenticated && (
              <button
                onClick={() => { signOut(); setMenuOpen(false); }}
                className="w-full text-left px-3 py-2.5 text-sm text-red-400 hover:bg-slate-800 rounded-lg"
              >
                Logout
              </button>
            )}
          </div>
        )}
      </div>
    </nav>
  );
};

export default Navbar;
