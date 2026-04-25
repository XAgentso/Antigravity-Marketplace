const { Resend } = require('resend');
const { RESEND_API_KEY, CLIENT_URL } = require('../config/env');

const resend = new Resend(RESEND_API_KEY);
const FROM = 'Antigravity <noreply@antigravity.market>';

const sendOrderConfirmation = async ({ to, order, items }) => {
  const itemsHtml = items
    .map(
      (item) =>
        `<tr>
          <td style="padding:8px;border-bottom:1px solid #eee">${item.product.title}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;text-align:center">${item.quantity}</td>
          <td style="padding:8px;border-bottom:1px solid #eee;text-align:right">₹${Number(item.subtotal).toFixed(2)}</td>
        </tr>`
    )
    .join('');

  await resend.emails.send({
    from: FROM,
    to,
    subject: `Order Confirmed — #${order.id.slice(0, 8).toUpperCase()}`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
        <h1 style="color:#6366f1">Antigravity</h1>
        <h2>Your order is confirmed! 🎉</h2>
        <p>Order ID: <strong>${order.id}</strong></p>
        <table style="width:100%;border-collapse:collapse">
          <thead>
            <tr>
              <th style="padding:8px;text-align:left;background:#f9fafb">Item</th>
              <th style="padding:8px;text-align:center;background:#f9fafb">Qty</th>
              <th style="padding:8px;text-align:right;background:#f9fafb">Price</th>
            </tr>
          </thead>
          <tbody>${itemsHtml}</tbody>
        </table>
        <p style="font-size:18px;font-weight:bold;text-align:right;margin-top:16px">
          Total: ₹${Number(order.totalAmount).toFixed(2)}
        </p>
        <a href="${CLIENT_URL}/orders/${order.id}" style="display:inline-block;padding:12px 24px;background:#6366f1;color:white;text-decoration:none;border-radius:8px;margin-top:16px">
          Track Order
        </a>
      </div>
    `,
  });
};

const sendPaymentFailure = async ({ to, amount }) => {
  await resend.emails.send({
    from: FROM,
    to,
    subject: 'Payment Failed — Antigravity',
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
        <h1 style="color:#6366f1">Antigravity</h1>
        <h2>Payment Failed ❌</h2>
        <p>Your payment of ₹${Number(amount).toFixed(2)} could not be processed.</p>
        <p>Please try again or use a different payment method.</p>
        <a href="${CLIENT_URL}/checkout" style="display:inline-block;padding:12px 24px;background:#6366f1;color:white;text-decoration:none;border-radius:8px">
          Try Again
        </a>
      </div>
    `,
  });
};

const sendStatusUpdate = async ({ to, order, newStatus }) => {
  const statusMessages = {
    CONFIRMED: 'Your order has been confirmed by the seller.',
    PACKED: 'Your order has been packed and is ready to ship.',
    SHIPPED: 'Your order is on its way!',
    DELIVERED: 'Your order has been delivered. Enjoy!',
    CANCELLED: 'Your order has been cancelled.',
  };

  await resend.emails.send({
    from: FROM,
    to,
    subject: `Order Update: ${newStatus} — #${order.id.slice(0, 8).toUpperCase()}`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
        <h1 style="color:#6366f1">Antigravity</h1>
        <h2>Order Status Updated</h2>
        <p>Order #${order.id}</p>
        <p><strong>${statusMessages[newStatus] || `Status changed to ${newStatus}`}</strong></p>
        <a href="${CLIENT_URL}/orders/${order.id}" style="display:inline-block;padding:12px 24px;background:#6366f1;color:white;text-decoration:none;border-radius:8px">
          View Order
        </a>
      </div>
    `,
  });
};

const sendPayoutConfirmation = async ({ to, amount, gatewayPayoutId }) => {
  await resend.emails.send({
    from: FROM,
    to,
    subject: 'Payout Processed — Antigravity',
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
        <h1 style="color:#6366f1">Antigravity</h1>
        <h2>Payout Processed 💰</h2>
        <p>Amount: <strong>₹${Number(amount).toFixed(2)}</strong></p>
        <p>Payout ID: ${gatewayPayoutId}</p>
        <p>Funds will appear in your bank account within 2-5 business days.</p>
      </div>
    `,
  });
};

const sendRefundNotification = async ({ to, amount, approved, reason }) => {
  await resend.emails.send({
    from: FROM,
    to,
    subject: `Refund ${approved ? 'Approved' : 'Rejected'} — Antigravity`,
    html: `
      <div style="font-family:sans-serif;max-width:600px;margin:0 auto">
        <h1 style="color:#6366f1">Antigravity</h1>
        <h2>Refund ${approved ? 'Approved ✅' : 'Rejected ❌'}</h2>
        ${approved
          ? `<p>Your refund of <strong>₹${Number(amount).toFixed(2)}</strong> has been approved and will be processed within 5-7 business days.</p>`
          : `<p>Your refund request has been rejected. Reason: <strong>${reason}</strong></p>`
        }
      </div>
    `,
  });
};

module.exports = {
  sendOrderConfirmation,
  sendPaymentFailure,
  sendStatusUpdate,
  sendPayoutConfirmation,
  sendRefundNotification,
};
