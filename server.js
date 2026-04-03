/**
 * ════════════════════════════════════════════════════════════════
 *   PULSE Energy — Payment Gateway Backend
 *   server.js  |  Node.js + Express
 *   Gateways: Razorpay (primary, INR) + Stripe (secondary, USD/INR)
 * ════════════════════════════════════════════════════════════════
 *
 *  QUICK START:
 *    1. npm install express cors dotenv razorpay stripe crypto
 *    2. cp .env.example .env  →  fill in your real keys
 *    3. node server.js  (or: npx nodemon server.js)
 *
 *  ENDPOINTS:
 *    POST  /api/razorpay/create-order    →  Create Razorpay order
 *    POST  /api/razorpay/verify          →  Verify signature (HMAC-SHA256)
 *    POST  /api/stripe/create-session    →  Create Stripe checkout session
 *    GET   /api/stripe/session/:id       →  Get session status
 *    POST  /webhook/razorpay             →  Razorpay webhook listener
 *    POST  /webhook/stripe               →  Stripe webhook listener
 *    GET   /api/health                   →  Health / mode check
 */

'use strict';

require('dotenv').config();
const express   = require('express');
const cors      = require('cors');
const crypto    = require('crypto');
const Razorpay  = require('razorpay');
const Stripe    = require('stripe');

/* ── Env validation ──────────────────────────────────────────── */
const REQUIRED = [
  'RAZORPAY_KEY_ID', 'RAZORPAY_KEY_SECRET',
  'STRIPE_SECRET_KEY', 'STRIPE_WEBHOOK_SECRET',
  'RAZORPAY_WEBHOOK_SECRET', 'FRONTEND_URL',
];
const missing = REQUIRED.filter(k => !process.env[k]);
const DEMO    = missing.length > 0;

if (DEMO) {
  console.warn('\n  ⚠  Missing env vars:', missing.join(', '));
  console.warn('  ⚠  Running in DEMO mode — real payments disabled.\n');
}

/* ── Clients ─────────────────────────────────────────────────── */
const razorpay = DEMO ? null : new Razorpay({
  key_id:     process.env.RAZORPAY_KEY_ID,
  key_secret: process.env.RAZORPAY_KEY_SECRET,
});

const stripe = DEMO ? null : new Stripe(process.env.STRIPE_SECRET_KEY, {
  apiVersion: '2024-04-10',
});

/* ── Product catalog ─────────────────────────────────────────── */
const CATALOG = {
  tropical: { name: 'PULSE Tropical Neon', priceINR: 49900,  priceUSD:  699 },
  berry:    { name: 'PULSE Berry Blast',   priceINR: 49900,  priceUSD:  699 },
  citrus:   { name: 'PULSE Citrus Surge',  priceINR: 49900,  priceUSD:  699 },
};

/* ── Helpers ─────────────────────────────────────────────────── */
const getProduct = id => {
  const p = CATALOG[id];
  if (!p) throw new Error(`Unknown flavorId: ${id}`);
  return p;
};
const validQty = q => {
  const n = parseInt(q, 10);
  if (isNaN(n) || n < 1 || n > 99) throw new Error('Quantity must be 1–99');
  return n;
};
const demoResp = extra => ({ demo: true, message: 'Add real API keys to .env to enable live payments', ...extra });

/* ── Express setup ───────────────────────────────────────────── */
const app  = express();
const PORT = process.env.PORT || 4000;
const path = require('path');

// Raw body required for webhook signature verification
app.use('/webhook', express.raw({ type: 'application/json' }));
app.use(express.json());
app.use(cors({ origin: process.env.FRONTEND_URL || '*', methods: ['GET', 'POST'] }));

// Safely serve frontend files explicitly
app.get('/', (req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/script.js', (req, res) => res.sendFile(path.join(__dirname, 'script.js')));
app.get('/shopping.jpg', (req, res) => res.sendFile(path.join(__dirname, 'shopping.jpg')));

/* ════════════════════════════════════════════════════════════════
   HEALTH CHECK
════════════════════════════════════════════════════════════════ */
app.get('/api/health', (_req, res) => {
  res.json({
    status:    'ok',
    mode:      DEMO ? 'demo' : 'live',
    timestamp: new Date().toISOString(),
    gateways:  { razorpay: !DEMO, stripe: !DEMO },
  });
});

/* ════════════════════════════════════════════════════════════════
   RAZORPAY — Create Order
   Frontend sends: { flavorId, quantity }
   Returns:        { id, amount, currency, key }
════════════════════════════════════════════════════════════════ */
app.post('/api/razorpay/create-order', async (req, res) => {
  try {
    const { flavorId = 'tropical', quantity = 1 } = req.body;
    const product = getProduct(flavorId);
    const qty     = validQty(quantity);
    const amount  = product.priceINR * qty; // in paise

    if (DEMO) {
      return res.json(demoResp({
        id: 'order_DEMO_' + Date.now(),
        amount, currency: 'INR', flavorId, qty,
      }));
    }

    const order = await razorpay.orders.create({
      amount,
      currency: 'INR',
      receipt:  `rcpt_${Date.now()}`,
      notes:    { product: product.name, flavor: flavorId, qty: String(qty) },
    });

    res.json({
      id:       order.id,
      amount:   order.amount,
      currency: order.currency,
      key:      process.env.RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error('[Razorpay create-order]', err.message);
    res.status(400).json({ error: err.message });
  }
});

/* ════════════════════════════════════════════════════════════════
   RAZORPAY — Verify Payment Signature
   Frontend sends: { razorpay_order_id, razorpay_payment_id, razorpay_signature }
   Returns:        { success: true, paymentId } | { success: false }
════════════════════════════════════════════════════════════════ */
app.post('/api/razorpay/verify', (req, res) => {
  try {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ success: false, error: 'Missing parameters' });
    }

    if (DEMO) {
      return res.json({ success: true, demo: true, paymentId: razorpay_payment_id });
    }

    const body     = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expected = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET)
      .update(body)
      .digest('hex');

    if (expected !== razorpay_signature) {
      console.warn('[Razorpay verify] Signature mismatch');
      return res.status(400).json({ success: false, error: 'Invalid signature' });
    }

    // ✅ Payment verified — update DB, send email, trigger fulfillment here
    console.log(`✅ [Razorpay] Verified: ${razorpay_payment_id}`);
    res.json({ success: true, paymentId: razorpay_payment_id });

  } catch (err) {
    console.error('[Razorpay verify]', err.message);
    res.status(500).json({ success: false, error: err.message });
  }
});

/* ════════════════════════════════════════════════════════════════
   STRIPE — Create Checkout Session
   Frontend sends: { flavorId, quantity, currency? }
   Returns:        { sessionId, url }
════════════════════════════════════════════════════════════════ */
app.post('/api/stripe/create-session', async (req, res) => {
  try {
    const { flavorId = 'tropical', quantity = 1, currency = 'usd' } = req.body;
    const product = getProduct(flavorId);
    const qty     = validQty(quantity);
    const unit    = currency === 'inr' ? product.priceINR : product.priceUSD;

    if (DEMO) {
      return res.json(demoResp({
        sessionId: 'cs_demo_' + Date.now(),
        url:       (process.env.FRONTEND_URL || 'http://localhost:3000') + '?payment=demo_success',
      }));
    }

    const session = await stripe.checkout.sessions.create({
      payment_method_types: ['card'],
      mode: 'payment',
      line_items: [{
        price_data: {
          currency,
          product_data: {
            name:        product.name,
            description: '12-pack case · PULSE Premium Hydration',
            images:      ['https://placehold.co/400x400/0c0c16/00e5ff?text=PULSE&font=montserrat'],
          },
          unit_amount: unit,
        },
        quantity: qty,
      }],
      success_url: `${process.env.FRONTEND_URL}?payment=success&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url:  `${process.env.FRONTEND_URL}?payment=cancelled`,
      metadata:    { flavorId, qty: String(qty) },
    });

    res.json({ sessionId: session.id, url: session.url });

  } catch (err) {
    console.error('[Stripe create-session]', err.message);
    res.status(400).json({ error: err.message });
  }
});

/* ════════════════════════════════════════════════════════════════
   STRIPE — Retrieve Session Status
   GET /api/stripe/session/:id
════════════════════════════════════════════════════════════════ */
app.get('/api/stripe/session/:id', async (req, res) => {
  try {
    if (DEMO) return res.json({ status: 'complete', demo: true });

    const session = await stripe.checkout.sessions.retrieve(req.params.id, {
      expand: ['payment_intent'],
    });
    res.json({
      status:          session.status,
      paymentStatus:   session.payment_status,
      amount:          session.amount_total,
      currency:        session.currency,
      customerEmail:   session.customer_details?.email,
    });
  } catch (err) {
    console.error('[Stripe session retrieve]', err.message);
    res.status(400).json({ error: err.message });
  }
});

/* ════════════════════════════════════════════════════════════════
   WEBHOOKS — Razorpay
   Configure URL in Razorpay dashboard: https://yourdomain.com/webhook/razorpay
════════════════════════════════════════════════════════════════ */
app.post('/webhook/razorpay', (req, res) => {
  try {
    if (!DEMO) {
      const sig    = req.headers['x-razorpay-signature'];
      const digest = crypto
        .createHmac('sha256', process.env.RAZORPAY_WEBHOOK_SECRET)
        .update(req.body)
        .digest('hex');
      if (digest !== sig) return res.status(400).json({ error: 'Invalid signature' });
    }

    const event = JSON.parse(req.body.toString());
    console.log(`[Razorpay Webhook] ${event.event}`);

    switch (event.event) {
      case 'payment.captured':
        onRzpPaymentCaptured(event.payload.payment.entity);
        break;
      case 'payment.failed':
        onRzpPaymentFailed(event.payload.payment.entity);
        break;
      case 'order.paid':
        onRzpOrderPaid(event.payload.order.entity);
        break;
      default:
        console.log('[Razorpay Webhook] Unhandled:', event.event);
    }

    res.json({ status: 'ok' });
  } catch (err) {
    console.error('[Razorpay Webhook]', err.message);
    res.status(500).json({ error: err.message });
  }
});

/* ════════════════════════════════════════════════════════════════
   WEBHOOKS — Stripe
   Configure URL in Stripe dashboard: https://yourdomain.com/webhook/stripe
════════════════════════════════════════════════════════════════ */
app.post('/webhook/stripe', (req, res) => {
  let event;
  if (!DEMO) {
    try {
      event = stripe.webhooks.constructEvent(
        req.body,
        req.headers['stripe-signature'],
        process.env.STRIPE_WEBHOOK_SECRET
      );
    } catch (err) {
      console.error('[Stripe Webhook] Sig verification failed:', err.message);
      return res.status(400).send(`Webhook Error: ${err.message}`);
    }
  } else {
    event = { type: 'demo', data: {} };
  }

  console.log(`[Stripe Webhook] ${event.type}`);

  switch (event.type) {
    case 'checkout.session.completed':
      onStripeCheckoutComplete(event.data.object);
      break;
    case 'payment_intent.payment_failed':
      onStripePaymentFailed(event.data.object);
      break;
    default:
      console.log('[Stripe Webhook] Unhandled:', event.type);
  }

  res.json({ received: true });
});

/* ════════════════════════════════════════════════════════════════
   EVENT HANDLERS
   Replace console.log with real DB updates, email triggers, etc.
════════════════════════════════════════════════════════════════ */
function onRzpPaymentCaptured(payment) {
  console.log(`✅ [Razorpay] Captured: ${payment.id} | ₹${payment.amount / 100}`);
  // TODO: db.orders.markPaid(payment.id)
  // TODO: sendConfirmationEmail(payment.email)
  // TODO: triggerFulfillment(payment.order_id)
}

function onRzpPaymentFailed(payment) {
  console.error(`❌ [Razorpay] Failed: ${payment.id} | ${payment.error_description}`);
  // TODO: db.orders.markFailed(payment.id)
  // TODO: notifyCustomer(payment.email)
}

function onRzpOrderPaid(order) {
  console.log(`✅ [Razorpay] Order paid: ${order.id}`);
}

function onStripeCheckoutComplete(session) {
  console.log(`✅ [Stripe] Checkout complete: ${session.id} | ${session.customer_details?.email}`);
  // TODO: db.orders.markPaid(session.id)
  // TODO: sendConfirmationEmail(session.customer_details.email)
}

function onStripePaymentFailed(pi) {
  console.error(`❌ [Stripe] Payment failed: ${pi.id}`);
}

/* ════════════════════════════════════════════════════════════════
   START
════════════════════════════════════════════════════════════════ */
app.listen(PORT, () => {
  console.log('');
  console.log('  ██████╗ ██╗   ██╗██╗     ███████╗███████╗');
  console.log('  ██╔══██╗██║   ██║██║     ██╔════╝██╔════╝');
  console.log('  ██████╔╝██║   ██║██║     ███████╗█████╗  ');
  console.log('  ██╔═══╝ ██║   ██║██║     ╚════██║██╔══╝  ');
  console.log('  ██║     ╚██████╔╝███████╗███████║███████╗');
  console.log('  ╚═╝      ╚═════╝ ╚══════╝╚══════╝╚══════╝');
  console.log('');
  console.log(`  🚀 Server  →  http://localhost:${PORT}`);
  console.log(`  🔑 Mode    →  ${DEMO ? '⚠  DEMO (no real payments)' : '✅ LIVE'}`);
  console.log(`  💳 Razorpay: ${process.env.RAZORPAY_KEY_ID ? '✅' : '❌'}   Stripe: ${process.env.STRIPE_SECRET_KEY ? '✅' : '❌'}`);
  console.log('');
  console.log('  Endpoints:');
  [
    'POST /api/razorpay/create-order',
    'POST /api/razorpay/verify',
    'POST /api/stripe/create-session',
    'GET  /api/stripe/session/:id',
    'POST /webhook/razorpay',
    'POST /webhook/stripe',
    'GET  /api/health',
  ].forEach(e => console.log(`    ${e}`));
  console.log('');
});

module.exports = app;
