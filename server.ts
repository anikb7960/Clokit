import crypto from 'crypto';
import dotenv from 'dotenv';
import express, {type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';
import {fileURLToPath} from 'url';

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const isProduction = process.env.NODE_ENV === 'production';
const PORT = Number(process.env.PORT) || 3000;

const app = express();
app.disable('x-powered-by');
app.use(express.json({limit: '1mb'}));

// Public gateway status (no secrets exposed)
app.get('/api/payments/config', (_req: Request, res: Response) => {
  const upiConfigured = Boolean(process.env.MERCHANT_UPI_ID);
  const razorpayConfigured = Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);
  const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
  const paypalConfigured = Boolean(process.env.PAYPAL_CLIENT_ID && process.env.PAYPAL_CLIENT_SECRET);
  res.json({
    upiConfigured,
    razorpayConfigured,
    stripeConfigured,
    paypalConfigured,
    paypalMode: process.env.PAYPAL_MODE || 'sandbox',
    currency: 'INR',
  });
});

// ---- Admin Username & Password Authentication (Server-Side Only) ----
const ADMIN_SESSION_SECRET =
  process.env.ADMIN_SESSION_SECRET || crypto.randomBytes(32).toString('hex');
const ADMIN_TOKEN_TTL_MS = 8 * 60 * 60 * 1000; // 8 hours
let claimedAdmin: {username: string; salt: string; hash: Buffer} | null = null;
const revokedTokenIds = new Set<string>();
const loginAttempts = new Map<string, {count: number; resetAt: number}>();

function hasEnvAdmin(): boolean {
  return Boolean(process.env.ADMIN_USERNAME?.trim() && process.env.ADMIN_PASSWORD);
}

function safeEqualText(a: string, b: string): boolean {
  const hashA = crypto.createHash('sha256').update(a).digest();
  const hashB = crypto.createHash('sha256').update(b).digest();
  return crypto.timingSafeEqual(hashA, hashB);
}

function issueAdminToken(username: string): {token: string; expiresAt: number} {
  const expiresAt = Date.now() + ADMIN_TOKEN_TTL_MS;
  const payloadObj = {
    sub: username,
    jti: crypto.randomBytes(12).toString('hex'),
    exp: expiresAt,
  };
  const payloadB64 = Buffer.from(JSON.stringify(payloadObj)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  return {token: `${payloadB64}.${sig}`, expiresAt};
}

function verifyAdminToken(authHeader?: string): {sub: string; jti: string; exp: number} | null {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const token = authHeader.slice(7).trim();
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [payloadB64, sigB64] = parts;
  const expectedSig = crypto
    .createHmac('sha256', ADMIN_SESSION_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const a = Buffer.from(sigB64);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;

  try {
    const parsed = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
      sub?: string;
      jti?: string;
      exp?: number;
    };
    if (!parsed.sub || !parsed.jti || !parsed.exp) return null;
    if (Date.now() > parsed.exp) return null;
    if (revokedTokenIds.has(parsed.jti)) return null;
    return {sub: parsed.sub, jti: parsed.jti, exp: parsed.exp};
  } catch {
    return null;
  }
}

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const record = loginAttempts.get(ip);
  if (!record || now > record.resetAt) {
    loginAttempts.set(ip, {count: 1, resetAt: now + 15 * 60 * 1000});
    return true;
  }
  if (record.count >= 10) return false;
  record.count += 1;
  return true;
}

app.get('/api/admin-auth/status', (_req: Request, res: Response) => {
  const envConfigured = hasEnvAdmin();
  res.json({
    envConfigured,
    needsSetup: !envConfigured && !claimedAdmin,
  });
});

app.post('/api/admin-auth/setup', (req: Request, res: Response) => {
  if (hasEnvAdmin() || claimedAdmin) {
    res.status(409).json({
      error: 'Admin credentials are already configured. Please sign in instead.',
    });
    return;
  }

  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

  if (rawUsername.length < 3 || rawUsername.length > 50 || !/^[a-zA-Z0-9._@-]+$/.test(rawUsername)) {
    res.status(400).json({
      error: 'Username must be 3–50 characters (letters, numbers, ., _, @, or -).',
    });
    return;
  }
  if (rawPassword.length < 8 || rawPassword.length > 128) {
    res.status(400).json({
      error: 'Password must be at least 8 characters long.',
    });
    return;
  }

  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(rawPassword, salt, 64);
  claimedAdmin = {username: rawUsername, salt, hash};

  const {token, expiresAt} = issueAdminToken(rawUsername);
  res.status(201).json({
    token,
    username: rawUsername,
    expiresAt,
    message: 'Admin credentials created for this server session.',
  });
});

app.post('/api/admin-auth/login', (req: Request, res: Response) => {
  const clientIp = String(req.ip || req.socket.remoteAddress || 'unknown');
  if (!checkRateLimit(clientIp)) {
    res.status(429).json({
      error: 'Too many login attempts. Please wait a few minutes and try again.',
    });
    return;
  }

  const rawUsername = typeof req.body?.username === 'string' ? req.body.username.trim() : '';
  const rawPassword = typeof req.body?.password === 'string' ? req.body.password : '';

  if (!rawUsername || !rawPassword) {
    res.status(400).json({error: 'Enter both admin username and password.'});
    return;
  }

  const envUser = process.env.ADMIN_USERNAME?.trim();
  const envPass = process.env.ADMIN_PASSWORD;

  let authenticated = false;
  if (envUser && envPass) {
    authenticated = safeEqualText(rawUsername, envUser) && safeEqualText(rawPassword, envPass);
  } else if (claimedAdmin) {
    const userMatches = safeEqualText(rawUsername, claimedAdmin.username);
    const derived = crypto.scryptSync(rawPassword, claimedAdmin.salt, 64);
    const passMatches =
      derived.length === claimedAdmin.hash.length &&
      crypto.timingSafeEqual(derived, claimedAdmin.hash);
    authenticated = userMatches && passMatches;
  } else {
    res.status(409).json({
      error: 'No admin account has been set up yet. Create your admin credentials first.',
      needsSetup: true,
    });
    return;
  }

  if (!authenticated) {
    res.status(401).json({error: 'Invalid admin username or password.'});
    return;
  }

  loginAttempts.delete(clientIp);
  const {token, expiresAt} = issueAdminToken(rawUsername);
  res.json({token, username: rawUsername, expiresAt});
});

app.get('/api/admin-auth/me', (req: Request, res: Response) => {
  const session = verifyAdminToken(req.headers.authorization);
  if (!session) {
    res.status(401).json({error: 'Admin session expired or invalid.'});
    return;
  }
  res.json({username: session.sub, expiresAt: session.exp});
});

app.post('/api/admin-auth/logout', (req: Request, res: Response) => {
  const session = verifyAdminToken(req.headers.authorization);
  if (session) {
    revokedTokenIds.add(session.jti);
  }
  res.json({ok: true});
});

// Verify real Indian PIN code via India Post directory to prevent fake orders
app.get('/api/verify-pincode/:pincode', async (req: Request, res: Response) => {
  const pin = String(req.params.pincode || '').trim();
  if (!/^[1-9][0-9]{5}$/.test(pin)) {
    res.status(400).json({
      valid: false,
      pincode: pin,
      error: 'Enter a valid 6-digit Indian PIN code (cannot start with 0).',
    });
    return;
  }

  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const postalRes = await fetch(`https://api.postalpincode.in/pincode/${pin}`, {
      signal: controller.signal,
    });
    if (!postalRes.ok) {
      res.status(503).json({
        valid: null,
        pincode: pin,
        error: 'Unable to verify with India Post right now.',
      });
      return;
    }

    const payload = (await postalRes.json()) as Array<{
      Status?: string;
      Message?: string;
      PostOffice?: Array<{
        Name?: string;
        District?: string;
        State?: string;
      }> | null;
    }>;
    const entry = Array.isArray(payload) ? payload[0] : undefined;
    const offices = entry?.PostOffice;

    if (entry?.Status !== 'Success' || !Array.isArray(offices) || offices.length === 0) {
      res.status(200).json({
        valid: false,
        pincode: pin,
        error: 'PIN code not found in India Post directory. Please enter a real delivery PIN code.',
      });
      return;
    }

    const first = offices[0];
    const officeName = first.Name || '';
    const district = first.District || '';
    const state = first.State || '';
    const cityState = [district, state].filter(Boolean).join(', ');

    res.json({
      valid: true,
      pincode: pin,
      officeName,
      district,
      state,
      cityState,
    });
  } catch (err) {
    console.error('PIN code lookup error:', err);
    res.status(503).json({
      valid: null,
      pincode: pin,
      error: 'Unable to reach India Post verification service right now.',
    });
  } finally {
    clearTimeout(timeout);
  }
});

// UPI payment intent (GPay, PhonePe, Paytm, BHIM)
app.post('/api/payments/upi-intent', (req: Request, res: Response) => {
  const {amount, orderNumber} = req.body ?? {};
  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 205000) {
    res.status(400).json({error: 'Invalid payment amount.'});
    return;
  }

  const merchantVpa = process.env.MERCHANT_UPI_ID;
  const txRef = `UPI-${merchantVpa ? 'LIVE' : 'TEST'}-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  const upiLink = merchantVpa
    ? `upi://pay?pa=${encodeURIComponent(merchantVpa)}&pn=${encodeURIComponent('Clockit')}&am=${numericAmount.toFixed(2)}&cu=INR&tn=${encodeURIComponent(`Order ${String(orderNumber || txRef).slice(0, 32)}`)}`
    : null;

  res.json({
    mode: merchantVpa ? 'live' : 'sandbox',
    paymentStatus: 'paid_test',
    paymentRef: txRef,
    upiLink,
    message: merchantVpa
      ? 'UPI payment request generated.'
      : 'Processed in UPI Sandbox Mode. Add MERCHANT_UPI_ID on the server for live UPI deep-links.',
  });
});

// Razorpay order creation proxy (server-side credentials only)
app.post('/api/payments/razorpay-order', async (req: Request, res: Response) => {
  const {amount, orderNumber} = req.body ?? {};
  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 205000) {
    res.status(400).json({error: 'Invalid payment amount.'});
    return;
  }

  const keyId = process.env.RAZORPAY_KEY_ID;
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keyId || !keySecret) {
    const testRef = `rzp_test_${crypto.randomBytes(6).toString('hex')}`;
    res.json({
      mode: 'sandbox',
      paymentStatus: 'paid_test',
      paymentRef: testRef,
      message: 'Processed in Razorpay Test Mode. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the server to enable live INR charges.',
    });
    return;
  }

  try {
    const basicAuth = Buffer.from(`${keyId}:${keySecret}`).toString('base64');
    const rzpRes = await fetch('https://api.razorpay.com/v1/orders', {
      method: 'POST',
      headers: {
        Authorization: `Basic ${basicAuth}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        amount: Math.round(numericAmount * 100), // paise
        currency: 'INR',
        receipt: String(orderNumber || `PL-${Date.now()}`).slice(0, 40),
      }),
    });
    const data = (await rzpRes.json()) as {id?: string; error?: {description?: string}};
    if (!rzpRes.ok || !data.id) {
      res.status(502).json({error: data.error?.description || 'Razorpay could not create order.'});
      return;
    }

    res.json({
      mode: 'live',
      paymentStatus: 'paid_test',
      paymentRef: data.id,
      keyId,
      message: 'Razorpay order created.',
    });
  } catch (err) {
    console.error('Razorpay API error:', err);
    res.status(502).json({error: 'Unable to reach Razorpay service.'});
  }
});

// Stripe checkout / intent proxy (server-side secret only)
app.post('/api/payments/stripe-intent', async (req: Request, res: Response) => {
  const {amount, currency = 'inr', customerEmail, orderNumber} = req.body ?? {};
  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 205000) {
    res.status(400).json({error: 'Invalid payment amount.'});
    return;
  }

  const stripeSecret = process.env.STRIPE_SECRET_KEY;
  if (!stripeSecret) {
    const testRef = `pi_test_${crypto.randomBytes(6).toString('hex')}`;
    res.json({
      mode: 'sandbox',
      paymentStatus: 'paid_test',
      paymentRef: testRef,
      message: 'Processed in Stripe Test Mode. Add STRIPE_SECRET_KEY on the server to enable live card charges.',
    });
    return;
  }

  try {
    const params = new URLSearchParams({
      amount: String(Math.round(numericAmount * 100)),
      currency: String(currency).toLowerCase(),
      'automatic_payment_methods[enabled]': 'true',
      description: `Clockit Order ${String(orderNumber || '').slice(0, 32)}`,
    });
    if (typeof customerEmail === 'string' && customerEmail.includes('@')) {
      params.set('receipt_email', customerEmail.slice(0, 200));
    }

    const stripeRes = await fetch('https://api.stripe.com/v1/payment_intents', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeSecret}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    });

    const data = (await stripeRes.json()) as {id?: string; client_secret?: string; error?: {message?: string}};
    if (!stripeRes.ok || !data.id) {
      res.status(502).json({error: data.error?.message || 'Stripe could not create payment intent.'});
      return;
    }

    res.json({
      mode: 'live',
      paymentStatus: 'paid_test',
      paymentRef: data.id,
      clientSecret: data.client_secret,
      message: 'Stripe payment intent created.',
    });
  } catch (err) {
    console.error('Stripe API error:', err);
    res.status(502).json({error: 'Unable to reach Stripe payment service.'});
  }
});

// PayPal order creation proxy (server-side credentials only)
app.post('/api/payments/paypal-order', async (req: Request, res: Response) => {
  const {amount, currency = 'INR', orderNumber} = req.body ?? {};
  const numericAmount = Number(amount);

  if (!Number.isFinite(numericAmount) || numericAmount <= 0 || numericAmount > 205000) {
    res.status(400).json({error: 'Invalid payment amount.'});
    return;
  }

  const clientId = process.env.PAYPAL_CLIENT_ID;
  const clientSecret = process.env.PAYPAL_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    const testRef = `PP-TEST-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
    res.json({
      mode: 'sandbox',
      paymentStatus: 'paid_test',
      paymentRef: testRef,
      message: 'Processed in PayPal Sandbox Mode. Add PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET on the server to enable live PayPal checkout.',
    });
    return;
  }

  const baseUrl =
    process.env.PAYPAL_MODE === 'live'
      ? 'https://api-m.paypal.com'
      : 'https://api-m.sandbox.paypal.com';

  try {
    const authToken = Buffer.from(`${clientId}:${clientSecret}`).toString('base64');
    const tokenRes = await fetch(`${baseUrl}/v1/oauth2/token`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${authToken}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: 'grant_type=client_credentials',
    });
    const tokenData = (await tokenRes.json()) as {access_token?: string};
    if (!tokenRes.ok || !tokenData.access_token) {
      res.status(502).json({error: 'PayPal authentication failed.'});
      return;
    }

    const orderRes = await fetch(`${baseUrl}/v2/checkout/orders`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${tokenData.access_token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        intent: 'CAPTURE',
        purchase_units: [
          {
            reference_id: String(orderNumber || '').slice(0, 32),
            amount: {
              currency_code: String(currency).toUpperCase(),
              value: numericAmount.toFixed(2),
            },
          },
        ],
      }),
    });
    const orderData = (await orderRes.json()) as {id?: string; links?: {rel: string; href: string}[]};
    if (!orderRes.ok || !orderData.id) {
      res.status(502).json({error: 'PayPal could not create order.'});
      return;
    }

    const approveLink = orderData.links?.find((l) => l.rel === 'approve')?.href;
    res.json({
      mode: process.env.PAYPAL_MODE === 'live' ? 'live' : 'sandbox',
      paymentStatus: 'paid_test',
      paymentRef: orderData.id,
      approveUrl: approveLink,
      message: 'PayPal order initialized.',
    });
  } catch (err) {
    console.error('PayPal API error:', err);
    res.status(502).json({error: 'Unable to reach PayPal service.'});
  }
});

async function startServer() {
  if (!isProduction) {
    // Serve a clean WebSocket-free /@vite/client module so Vite 8 never opens
    // a failing HMR WebSocket to port 24678 inside the hosted preview proxy.
    app.get('/@vite/client', (_req: Request, res: Response) => {
      res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.send(`
const sheetsMap = new Map();

export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
    sheetsMap.set(id, style);
  } else {
    style.textContent = content;
  }
}

export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style) {
    document.head.removeChild(style);
    sheetsMap.delete(id);
  }
}

export function injectQuery(url, queryToInject) {
  if (!url || (url[0] !== '.' && url[0] !== '/')) return url;
  const pathname = url.replace(/[?#].*$/, '');
  const { search, hash } = new URL(url, 'http://vite.dev');
  return \`\${pathname}?\${queryToInject}\${search ? '&' + search.slice(1) : ''}\${hash || ''}\`;
}

export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    invalidate() {},
    decline() {},
    on() {},
    off() {},
    send() {},
  };
}

export class ErrorOverlay extends HTMLElement {}
`);
    });

    const {createServer: createViteServer} = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      const indexFile = path.join(distPath, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Clockit server running on http://localhost:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
