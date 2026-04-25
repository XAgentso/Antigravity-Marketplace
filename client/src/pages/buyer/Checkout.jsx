import { useState } from 'react';
import { useSelector, useDispatch } from 'react-redux';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { TrashIcon, ShoppingBagIcon } from '@heroicons/react/24/outline';
import toast from 'react-hot-toast';
import api from '../../lib/axios';
import { selectCartItems, selectCartTotal, updateQty, removeItem } from '../../store/cartSlice';
import StripeProvider from '../../components/payment/StripeProvider';
import CheckoutForm from '../../components/payment/CheckoutForm';
import Loader from '../../components/ui/Loader';

const shippingSchema = z.object({
  name: z.string().min(2),
  line1: z.string().min(5),
  city: z.string().min(2),
  state: z.string().min(2),
  postalCode: z.string().min(6).max(6),
});

const Checkout = () => {
  const items = useSelector(selectCartItems);
  const total = useSelector(selectCartTotal);
  const dispatch = useDispatch();
  const [clientSecret, setClientSecret] = useState(null);
  const [orderId, setOrderId] = useState(null);
  const [step, setStep] = useState('cart'); // 'cart' | 'shipping' | 'payment'

  const platformFee = total * 0.10;
  const grandTotal = total;

  const { register, handleSubmit, formState: { errors } } = useForm({
    resolver: zodResolver(shippingSchema),
  });

  const { mutate: createIntent, isPending } = useMutation({
    mutationFn: (shipping) =>
      api.post('/payments/create-intent', {
        items: items.map((i) => ({ productId: i.productId, quantity: i.quantity })),
        shippingAddress: { ...shipping, country: 'IN' },
      }).then((r) => r.data),
    onSuccess: ({ clientSecret, orderId }) => {
      setClientSecret(clientSecret);
      setOrderId(orderId);
      setStep('payment');
    },
    onError: (err) => {
      toast.error(err.response?.data?.message || 'Failed to initiate payment');
    },
  });

  if (items.length === 0) {
    return (
      <div className="min-h-screen bg-slate-950 pt-20 flex flex-col items-center justify-center">
        <ShoppingBagIcon className="w-16 h-16 text-slate-600 mb-4" />
        <h2 className="text-2xl font-bold text-slate-300 mb-2">Your cart is empty</h2>
        <a href="/shop" className="btn-primary mt-4">Start Shopping</a>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-slate-950 pt-20 pb-12">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        <h1 className="text-3xl font-bold mb-8">
          {step === 'payment' ? 'Complete Payment' : 'Checkout'}
        </h1>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
          {/* Order Summary */}
          <div className="lg:col-span-2 space-y-4">
            {step === 'cart' && (
              <>
                <div className="card">
                  <h2 className="text-lg font-semibold mb-4">Cart Items</h2>
                  <div className="space-y-4">
                    {items.map((item) => (
                      <div key={item.productId} className="flex items-center gap-4">
                        <div className="w-16 h-16 rounded-xl overflow-hidden bg-slate-800 flex-shrink-0">
                          {item.image ? (
                            <img src={item.image} alt={item.title} className="w-full h-full object-cover" />
                          ) : (
                            <div className="w-full h-full flex items-center justify-center text-2xl">📦</div>
                          )}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-medium text-slate-200 truncate">{item.title}</p>
                          <p className="text-sm text-brand-400 font-semibold">₹{item.price.toLocaleString('en-IN')}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => dispatch(updateQty({ productId: item.productId, quantity: item.quantity - 1 }))}
                            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300"
                          >−</button>
                          <span className="w-8 text-center font-medium">{item.quantity}</span>
                          <button
                            onClick={() => dispatch(updateQty({ productId: item.productId, quantity: item.quantity + 1 }))}
                            className="w-8 h-8 rounded-lg bg-slate-800 hover:bg-slate-700 flex items-center justify-center text-slate-300"
                          >+</button>
                        </div>
                        <button
                          onClick={() => dispatch(removeItem(item.productId))}
                          className="p-2 text-red-400 hover:bg-red-500/10 rounded-lg transition-colors"
                        >
                          <TrashIcon className="w-4 h-4" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
                <button onClick={() => setStep('shipping')} className="btn-primary w-full py-3">
                  Continue to Shipping →
                </button>
              </>
            )}

            {step === 'shipping' && (
              <div className="card">
                <h2 className="text-lg font-semibold mb-4">Shipping Address</h2>
                <form id="shipping-form" onSubmit={handleSubmit(createIntent)} className="space-y-4">
                  <div>
                    <label className="label">Full Name</label>
                    <input {...register('name')} className="input" placeholder="John Doe" />
                    {errors.name && <p className="text-red-400 text-xs mt-1">{errors.name.message}</p>}
                  </div>
                  <div>
                    <label className="label">Address Line</label>
                    <input {...register('line1')} className="input" placeholder="123, Main Street, Apt 4" />
                    {errors.line1 && <p className="text-red-400 text-xs mt-1">{errors.line1.message}</p>}
                  </div>
                  <div className="grid grid-cols-2 gap-4">
                    <div>
                      <label className="label">City</label>
                      <input {...register('city')} className="input" placeholder="Mumbai" />
                      {errors.city && <p className="text-red-400 text-xs mt-1">{errors.city.message}</p>}
                    </div>
                    <div>
                      <label className="label">State</label>
                      <input {...register('state')} className="input" placeholder="Maharashtra" />
                      {errors.state && <p className="text-red-400 text-xs mt-1">{errors.state.message}</p>}
                    </div>
                  </div>
                  <div>
                    <label className="label">PIN Code</label>
                    <input {...register('postalCode')} className="input" placeholder="400001" maxLength={6} />
                    {errors.postalCode && <p className="text-red-400 text-xs mt-1">{errors.postalCode.message}</p>}
                  </div>
                  <div className="flex gap-3">
                    <button type="button" onClick={() => setStep('cart')} className="btn-secondary flex-1">
                      ← Back
                    </button>
                    <button type="submit" id="proceed-to-payment-btn" disabled={isPending} className="btn-primary flex-1 py-3">
                      {isPending ? <Loader size="sm" /> : 'Proceed to Payment →'}
                    </button>
                  </div>
                </form>
              </div>
            )}

            {step === 'payment' && clientSecret && (
              <div className="card">
                <h2 className="text-lg font-semibold mb-4">Payment Details</h2>
                <StripeProvider clientSecret={clientSecret}>
                  <CheckoutForm orderId={orderId} />
                </StripeProvider>
              </div>
            )}
          </div>

          {/* Order Summary sidebar */}
          <div className="lg:col-span-1">
            <div className="card sticky top-24">
              <h2 className="text-lg font-semibold mb-4">Order Summary</h2>
              <div className="space-y-3 text-sm">
                {items.map((item) => (
                  <div key={item.productId} className="flex justify-between text-slate-300">
                    <span className="truncate max-w-[150px]">{item.title} × {item.quantity}</span>
                    <span>₹{(item.price * item.quantity).toLocaleString('en-IN')}</span>
                  </div>
                ))}
                <div className="border-t border-slate-700 pt-3 space-y-2">
                  <div className="flex justify-between text-slate-400">
                    <span>Subtotal</span>
                    <span>₹{total.toLocaleString('en-IN')}</span>
                  </div>
                  <div className="flex justify-between text-slate-400">
                    <span>Platform fee (10%)</span>
                    <span>₹{platformFee.toFixed(2)}</span>
                  </div>
                  <div className="flex justify-between font-bold text-lg text-slate-100 border-t border-slate-700 pt-2">
                    <span>Total</span>
                    <span className="text-brand-400">₹{grandTotal.toLocaleString('en-IN')}</span>
                  </div>
                </div>
              </div>
              <div className="mt-4 p-3 bg-green-500/10 rounded-xl border border-green-500/20 text-xs text-green-400">
                🔒 Secured by Stripe
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
