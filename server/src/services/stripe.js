const Stripe = require('stripe');
const { STRIPE_SECRET_KEY } = require('../config/env');

const stripe = new Stripe(STRIPE_SECRET_KEY, {
  apiVersion: '2024-04-10',
  telemetry: false,
});

module.exports = stripe;
