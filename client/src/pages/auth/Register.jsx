import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { useAuth } from '../../hooks/useAuth';
import api from '../../lib/axios';

const schema = z.object({
  name: z.string().min(2, 'Name must be at least 2 characters'),
  email: z.string().email('Enter a valid email'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
  role: z.enum(['BUYER', 'SELLER']),
});

const Register = () => {
  const { signIn } = useAuth();
  const navigate = useNavigate();

  const { register, handleSubmit, watch, formState: { errors } } = useForm({
    resolver: zodResolver(schema),
    defaultValues: { role: 'BUYER' },
  });

  const selectedRole = watch('role');

  const { mutate, isPending } = useMutation({
    mutationFn: (data) => api.post('/auth/register', data).then((r) => r.data),
    onSuccess: ({ token, user }) => {
      signIn({ token, user });
      toast.success(`Account created! Welcome, ${user.name}!`);
      if (user.role === 'SELLER') navigate('/seller/dashboard');
      else navigate('/shop');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Registration failed');
    },
  });

  return (
    <div className="min-h-screen flex items-center justify-center px-4 bg-slate-950 py-12">
      <div className="absolute inset-0 overflow-hidden pointer-events-none">
        <div className="absolute top-1/4 left-1/2 -translate-x-1/2 w-96 h-96 bg-purple-600/15 rounded-full blur-3xl" />
      </div>

      <div className="w-full max-w-md animate-slide-up relative">
        <div className="text-center mb-8">
          <div className="inline-flex items-center gap-2 mb-4">
            <div className="w-10 h-10 rounded-xl bg-brand-600 flex items-center justify-center">
              <svg className="w-6 h-6 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 10V3L4 14h7v7l9-11h-7z" />
              </svg>
            </div>
            <span className="text-2xl font-bold gradient-text">Antigravity</span>
          </div>
          <h1 className="text-3xl font-bold text-slate-100">Create account</h1>
          <p className="text-slate-400 mt-2">Join the marketplace</p>
        </div>

        <div className="card border-slate-700/50 shadow-2xl">
          <form onSubmit={handleSubmit(mutate)} className="space-y-4" id="register-form">
            {/* Role selector */}
            <div>
              <label className="label">I want to</label>
              <div className="grid grid-cols-2 gap-3">
                {['BUYER', 'SELLER'].map((role) => (
                  <label
                    key={role}
                    className={`relative flex flex-col items-center gap-2 p-4 rounded-xl border-2 cursor-pointer transition-all ${
                      selectedRole === role
                        ? 'border-brand-500 bg-brand-600/10'
                        : 'border-slate-700 hover:border-slate-600'
                    }`}
                  >
                    <input
                      type="radio"
                      value={role}
                      {...register('role')}
                      className="sr-only"
                    />
                    <span className="text-2xl">{role === 'BUYER' ? '🛒' : '🏪'}</span>
                    <span className="text-sm font-semibold">
                      {role === 'BUYER' ? 'Buy Products' : 'Sell Products'}
                    </span>
                  </label>
                ))}
              </div>
            </div>

            <div>
              <label className="label">Full Name</label>
              <input
                {...register('name')}
                id="name-input"
                className="input"
                placeholder="John Doe"
              />
              {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name.message}</p>}
            </div>

            <div>
              <label className="label">Email</label>
              <input
                {...register('email')}
                type="email"
                id="email-input"
                className="input"
                placeholder="you@example.com"
              />
              {errors.email && <p className="text-red-400 text-xs mt-1">{errors.email.message}</p>}
            </div>

            <div>
              <label className="label">Password</label>
              <input
                {...register('password')}
                type="password"
                id="password-input"
                className="input"
                placeholder="Min 8 characters"
              />
              {errors.password && <p className="text-red-400 text-xs mt-1">{errors.password.message}</p>}
            </div>

            {selectedRole === 'SELLER' && (
              <div className="p-3 bg-purple-500/10 border border-purple-500/30 rounded-xl text-sm text-purple-300">
                🏪 You'll set up your Stripe payment account after registration to receive payouts.
              </div>
            )}

            <button
              type="submit"
              id="register-btn"
              disabled={isPending}
              className="btn-primary w-full py-3 mt-2"
            >
              {isPending ? 'Creating account...' : 'Create Account'}
            </button>
          </form>

          <p className="text-center text-sm text-slate-400 mt-6">
            Already have an account?{' '}
            <Link to="/login" className="text-brand-400 hover:text-brand-300 font-medium">
              Sign in
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default Register;
