import { useDispatch } from 'react-redux';
import { useNavigate } from 'react-router-dom';
import toast from 'react-hot-toast';
import { clearCart } from '../../store/cartSlice';

const RazorpayCheckout = ({ orderData, shippingAddress }) => {
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const handlePayment = () => {
    const options = {
      key: orderData.key,
      amount: orderData.amount,
      currency: orderData.currency,
      name: "Antigravity Marketplace",
      description: "Order Checkout",
      image: "/logo.svg",
      order_id: orderData.gatewayOrderId,
      handler: function (response) {
        // Payment success callback
        // response.razorpay_payment_id
        // response.razorpay_order_id
        // response.razorpay_signature
        
        dispatch(clearCart());
        toast.success('Payment successful! 🎉');
        navigate('/orders', { state: { success: true } });
      },
      prefill: {
        name: shippingAddress.name,
        email: "", 
        contact: "",
      },
      notes: {
        address: shippingAddress.line1,
      },
      theme: {
        color: "#6366f1",
      },
      modal: {
        ondismiss: function() {
          toast.error("Payment cancelled");
        }
      }
    };

    try {
      const rzp = new window.Razorpay(options);
      rzp.on('payment.failed', function (response) {
        toast.error(response.error.description);
      });
      rzp.open();
    } catch (err) {
      toast.error("Razorpay SDK failed to load");
    }
  };

  return (
    <div className="space-y-6">
      <div className="p-6 bg-slate-800/30 rounded-2xl border border-slate-700/50 text-center">
        <p className="text-slate-400 mb-6">
          Ready to complete your order of <span className="text-white font-semibold">₹{(orderData.amount / 100).toLocaleString('en-IN')}</span>?
        </p>
        <button
          onClick={handlePayment}
          className="btn-primary w-full py-4 text-lg font-bold shadow-lg shadow-indigo-500/20 group relative overflow-hidden"
          id="pay-now-btn"
        >
          <span className="relative z-10">Pay with Razorpay</span>
          <div className="absolute inset-0 bg-gradient-to-r from-indigo-600 to-purple-600 opacity-0 group-hover:opacity-100 transition-opacity duration-300"></div>
        </button>
      </div>
      
      <div className="flex items-center justify-center gap-4 text-[10px] uppercase tracking-widest text-slate-500 font-bold">
        <span className="h-[1px] w-8 bg-slate-800"></span>
        SECURED BY RAZORPAY
        <span className="h-[1px] w-8 bg-slate-800"></span>
      </div>
    </div>
  );
};

export default RazorpayCheckout;
