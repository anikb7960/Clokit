import crypto from 'crypto';
import dotenv from 'dotenv';
import express, {type Request, type Response} from 'express';
import fs from 'fs';
import path from 'path';

dotenv.config();

export const apiApp = express();
apiApp.disable('x-powered-by');
apiApp.set('trust proxy', 1);
apiApp.use(express.json({limit: '1mb'}));

const isVercel = Boolean(process.env.VERCEL);

// Public gateway status (no secrets exposed)
apiApp.get('/api/payments/config', (_req: Request, res: Response) => {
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

apiApp.get('/api/admin-auth/status', (_req: Request, res: Response) => {
  const envConfigured = hasEnvAdmin();
  res.setHeader('Cache-Control', 'no-store');
  res.json({
    envConfigured,
    needsSetup: !envConfigured && !claimedAdmin && !isVercel,
    serverless: isVercel,
  });
});

apiApp.post('/api/admin-auth/setup', (req: Request, res: Response) => {
  if (isVercel && !hasEnvAdmin()) {
    res.status(503).json({
      error:
        'Add ADMIN_USERNAME and ADMIN_PASSWORD in Vercel Project Settings → Environment Variables, then redeploy.',
      serverlessUnconfigured: true,
    });
    return;
  }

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

apiApp.post('/api/admin-auth/login', (req: Request, res: Response) => {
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
  } else if (isVercel) {
    res.status(503).json({
      error:
        'Admin login is not configured on Vercel yet. Add ADMIN_USERNAME and ADMIN_PASSWORD in Vercel Project Settings → Environment Variables, then redeploy.',
      serverlessUnconfigured: true,
    });
    return;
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

apiApp.get('/api/admin-auth/me', (req: Request, res: Response) => {
  const session = verifyAdminToken(req.headers.authorization);
  if (!session) {
    res.status(401).json({error: 'Admin session expired or invalid.'});
    return;
  }
  res.json({username: session.sub, expiresAt: session.exp});
});

apiApp.post('/api/admin-auth/logout', (req: Request, res: Response) => {
  const session = verifyAdminToken(req.headers.authorization);
  if (session) {
    revokedTokenIds.add(session.jti);
  }
  res.json({ok: true});
});

// Verify real Indian PIN code via India Post directory to prevent fake orders
apiApp.get('/api/verify-pincode/:pincode', async (req: Request, res: Response) => {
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
apiApp.post('/api/payments/upi-intent', (req: Request, res: Response) => {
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
apiApp.post('/api/payments/razorpay-order', async (req: Request, res: Response) => {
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
      message:
        'Processed in Razorpay Test Mode. Add RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET on the server to enable live INR charges.',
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
        amount: Math.round(numericAmount * 100),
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
      orderId: data.id,
      amount: Math.round(numericAmount * 100),
      currency: 'INR',
      keyId,
      message: 'Razorpay order created.',
    });
  } catch (err) {
    console.error('Razorpay API error:', err);
    res.status(502).json({error: 'Unable to reach Razorpay service.'});
  }
});

// Razorpay HMAC-SHA256 signature verification (server-side secret only)
apiApp.post('/api/payments/razorpay-verify', (req: Request, res: Response) => {
  const {razorpay_order_id, razorpay_payment_id, razorpay_signature} = req.body ?? {};
  const keySecret = process.env.RAZORPAY_KEY_SECRET;
  if (!keySecret) {
    res.status(503).json({verified: false, error: 'Razorpay secret is not configured on the server.'});
    return;
  }

  if (
    typeof razorpay_order_id !== 'string' ||
    typeof razorpay_payment_id !== 'string' ||
    typeof razorpay_signature !== 'string' ||
    !razorpay_order_id.trim() ||
    !razorpay_payment_id.trim() ||
    !/^[a-f0-9]{64}$/i.test(razorpay_signature.trim())
  ) {
    res.status(400).json({verified: false, error: 'Invalid Razorpay verification payload.'});
    return;
  }

  const expectedHex = crypto
    .createHmac('sha256', keySecret)
    .update(`${razorpay_order_id.trim()}|${razorpay_payment_id.trim()}`)
    .digest('hex');

  const expectedBuf = Buffer.from(expectedHex, 'hex');
  const receivedBuf = Buffer.from(razorpay_signature.trim(), 'hex');
  const isValid =
    expectedBuf.length === receivedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, receivedBuf);

  if (!isValid) {
    res.status(400).json({verified: false, error: 'Payment signature verification failed.'});
    return;
  }

  res.json({
    verified: true,
    paymentRef: razorpay_payment_id.trim().slice(0, 120),
    paymentStatus: 'paid_test',
  });
});

// Stripe checkout / intent proxy (server-side secret only)
apiApp.post('/api/payments/stripe-intent', async (req: Request, res: Response) => {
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
      message:
        'Processed in Stripe Test Mode. Add STRIPE_SECRET_KEY on the server to enable live card charges.',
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

    const data = (await stripeRes.json()) as {
      id?: string;
      client_secret?: string;
      error?: {message?: string};
    };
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
apiApp.post('/api/payments/paypal-order', async (req: Request, res: Response) => {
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
      message:
        'Processed in PayPal Sandbox Mode. Add PAYPAL_CLIENT_ID and PAYPAL_CLIENT_SECRET on the server to enable live PayPal checkout.',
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
    const orderData = (await orderRes.json()) as {
      id?: string;
      links?: {rel: string; href: string}[];
    };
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

// ---- Delivery Partner Integration (Shiprocket Multi-Courier Aggregator) ----
const BOOTSTRAPPED_ADMIN_EMAIL = 'anikb7960@gmail.com';
const BOOTSTRAPPED_ADMIN_UIDS = new Set(['jEB3E99gg0bNFpETOpq8AbMgdTp2']);

interface FirebasePublicConfig {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId: string;
}

function getFirebasePublicConfig(): FirebasePublicConfig | null {
  if (
    process.env.FIREBASE_PROJECT_ID &&
    process.env.FIREBASE_API_KEY &&
    process.env.FIREBASE_DATABASE_ID
  ) {
    return {
      projectId: process.env.FIREBASE_PROJECT_ID,
      apiKey: process.env.FIREBASE_API_KEY,
      firestoreDatabaseId: process.env.FIREBASE_DATABASE_ID,
    };
  }
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as Partial<FirebasePublicConfig>;
    if (raw.projectId && raw.apiKey && raw.firestoreDatabaseId) {
      return {
        projectId: raw.projectId,
        apiKey: raw.apiKey,
        firestoreDatabaseId: raw.firestoreDatabaseId,
      };
    }
  } catch {
    return null;
  }
  return null;
}

async function verifyFirebaseAdminRequest(authHeader?: string): Promise<{uid: string; email: string} | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) return null;
  const idToken = authHeader.slice(7).trim();
  if (!idToken || idToken.length > 4096) return null;

  const cfg = getFirebasePublicConfig();
  if (!cfg) return null;

  try {
    const lookupRes = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(cfg.apiKey)}`,
      {
        method: 'POST',
        headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({idToken}),
      },
    );
    if (!lookupRes.ok) return null;
    const data = (await lookupRes.json()) as {
      users?: Array<{localId?: string; email?: string; emailVerified?: boolean}>;
    };
    const account = data.users?.[0];
    if (!account?.localId) return null;

    const uid = account.localId;
    const email = String(account.email || '').toLowerCase();
    const isOwner = Boolean(account.emailVerified && email === BOOTSTRAPPED_ADMIN_EMAIL);
    if (isOwner || BOOTSTRAPPED_ADMIN_UIDS.has(uid)) {
      return {uid, email};
    }

    // Verify dynamic admin membership using caller's own token against Firestore rules
    const adminDocRes = await fetch(
      `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(cfg.projectId)}/databases/${encodeURIComponent(cfg.firestoreDatabaseId)}/documents/admins/${encodeURIComponent(uid)}`,
      {
        headers: {Authorization: `Bearer ${idToken}`},
      },
    );
    if (adminDocRes.ok) {
      return {uid, email};
    }
    return null;
  } catch {
    return null;
  }
}

let cachedEkartToken: {token: string; expiresAt: number} | null = null;

const EKART_DEFAULT_BASE_URL = 'https://app.elite.ekartlogistics.in';

function getEkartBaseUrl(): string {
  const raw = process.env.EKART_API_BASE_URL?.trim();
  if (!raw) return EKART_DEFAULT_BASE_URL;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' && parsed.hostname.endsWith('ekartlogistics.in')) {
      return `${parsed.protocol}//${parsed.host}`;
    }
  } catch {
    // Fall back to official Ekart Elite base URL
  }
  return EKART_DEFAULT_BASE_URL;
}

function isEkartConfigured(): boolean {
  return Boolean(
    process.env.EKART_CLIENT_ID?.trim() &&
      process.env.EKART_USERNAME?.trim() &&
      process.env.EKART_PASSWORD,
  );
}

async function getEkartToken(): Promise<string> {
  if (cachedEkartToken && Date.now() < cachedEkartToken.expiresAt) {
    return cachedEkartToken.token;
  }
  const clientId = process.env.EKART_CLIENT_ID?.trim();
  const username = process.env.EKART_USERNAME?.trim();
  const password = process.env.EKART_PASSWORD;
  if (!clientId || !username || !password) {
    throw new Error('Ekart credentials are not configured.');
  }

  const baseUrl = getEkartBaseUrl();
  const loginRes = await fetch(
    `${baseUrl}/integrations/v2/auth/token/${encodeURIComponent(clientId)}`,
    {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({username, password}),
    },
  );
  const rawText = await loginRes.text();
  let loginData: {
    access_token?: string;
    token?: string;
    expires_in?: number;
    message?: string;
    description?: string;
    error?: string;
    statusCode?: number;
  } = {};
  try {
    loginData = rawText ? (JSON.parse(rawText) as typeof loginData) : {};
  } catch {
    throw new Error(`Ekart returned an unexpected response (HTTP ${loginRes.status}).`);
  }
  const token = loginData.access_token || loginData.token;
  if (!loginRes.ok || !token) {
    const detail = [loginData.description, loginData.message, loginData.error]
      .filter((part): part is string => typeof part === 'string' && part.trim().length > 0)
      .join(' — ');
    throw new Error(detail || `Ekart authentication failed (HTTP ${loginRes.status}).`);
  }

  // Ekart tokens typically expire after 24 hours; cache safely for 23 hours (or expires_in - 5m).
  const ttlMs =
    typeof loginData.expires_in === 'number' && loginData.expires_in > 600
      ? (loginData.expires_in - 300) * 1000
      : 23 * 60 * 60 * 1000;
  cachedEkartToken = {
    token,
    expiresAt: Date.now() + ttlMs,
  };
  return token;
}

// Public Ekart configuration (never exposes secrets)
apiApp.get('/api/shipping/config', (_req: Request, res: Response) => {
  const configured = isEkartConfigured();
  res.json({
    provider: 'ekart',
    configured,
    mode: configured ? 'live' : 'sandbox',
    pickupLocation: process.env.EKART_PICKUP_LOCATION?.trim() || 'Primary',
  });
});

// Admin-only: verify Ekart env vars and test a live token handshake (never exposes secret values)
apiApp.post('/api/shipping/ekart/verify', async (req: Request, res: Response) => {
  const admin = await verifyFirebaseAdminRequest(req.headers.authorization);
  if (!admin) {
    res.status(401).json({ok: false, error: 'Admin sign-in required to test Ekart connection.'});
    return;
  }

  const missing: string[] = [];
  if (!process.env.EKART_CLIENT_ID?.trim()) missing.push('EKART_CLIENT_ID');
  if (!process.env.EKART_USERNAME?.trim()) missing.push('EKART_USERNAME');
  if (!process.env.EKART_PASSWORD) missing.push('EKART_PASSWORD');

  if (missing.length > 0) {
    res.json({
      ok: false,
      mode: 'sandbox',
      missing,
      message: `Missing required server variable(s): ${missing.join(', ')}.`,
    });
    return;
  }

  try {
    cachedEkartToken = null;
    await getEkartToken();
    res.json({
      ok: true,
      mode: 'live',
      pickupLocation: process.env.EKART_PICKUP_LOCATION?.trim() || 'Primary',
      message: 'Connected to Ekart Elite API successfully.',
    });
  } catch (err) {
    res.status(502).json({
      ok: false,
      mode: 'live',
      error:
        err instanceof Error
          ? err.message
          : 'Ekart rejected the credentials. Please double-check Client ID, Username, and Password.',
    });
  }
});

// Ekart PIN code serviceability & estimated rate check
apiApp.get('/api/shipping/rates', async (req: Request, res: Response) => {
  const deliveryPin = String(req.query.pincode || '').trim();
  if (!/^[1-9][0-9]{5}$/.test(deliveryPin)) {
    res.status(400).json({error: 'Enter a valid 6-digit Indian PIN code.'});
    return;
  }

  if (!isEkartConfigured()) {
    res.json({
      mode: 'sandbox',
      provider: 'ekart',
      serviceable: true,
      couriers: [{name: 'Ekart Standard', rate: 79, etd: '3–5 business days'}],
      message:
        'Estimated Ekart rate shown. Add Ekart credentials on the server for live serviceability.',
    });
    return;
  }

  try {
    const token = await getEkartToken();
    const baseUrl = getEkartBaseUrl();
    const ekRes = await fetch(
      `${baseUrl}/api/v2/serviceability/${encodeURIComponent(deliveryPin)}`,
      {
        headers: {Authorization: `Bearer ${token}`},
      },
    );
    const data = (await ekRes.json()) as {
      serviceable?: boolean;
      status?: boolean;
      estimated_delivery_days?: string | number;
      cod_available?: boolean;
      prepaid_available?: boolean;
      message?: string;
    };
    const isServiceable = Boolean(data.serviceable ?? data.status ?? ekRes.ok);
    const etd = data.estimated_delivery_days
      ? `${data.estimated_delivery_days} business days`
      : '3–5 business days';
    res.json({
      mode: 'live',
      provider: 'ekart',
      serviceable: isServiceable,
      couriers: isServiceable ? [{name: 'Ekart Standard', rate: 79, etd}] : [],
    });
  } catch (err) {
    console.error('Ekart serviceability error:', err);
    res.status(502).json({error: 'Unable to check Ekart serviceability right now.'});
  }
});

// Admin-only: create an Ekart Logistics shipment from a Clockit order
apiApp.post('/api/shipping/ekart/create-order', async (req: Request, res: Response) => {
  const admin = await verifyFirebaseAdminRequest(req.headers.authorization);
  if (!admin) {
    res.status(401).json({error: 'Admin sign-in required to create Ekart shipments.'});
    return;
  }

  const body = req.body ?? {};
  const orderNumber = typeof body.orderNumber === 'string' ? body.orderNumber.trim().slice(0, 32) : '';
  const customerName = typeof body.customerName === 'string' ? body.customerName.trim().slice(0, 120) : '';
  const customerEmail = typeof body.customerEmail === 'string' ? body.customerEmail.trim().slice(0, 200) : '';
  const phoneDigits = String(body.phone || '').replace(/\D/g, '').slice(-10);
  const address = typeof body.address === 'string' ? body.address.trim().slice(0, 250) : '';
  const cityRaw = typeof body.city === 'string' ? body.city.trim().slice(0, 100) : '';
  const postalCode = String(body.postalCode || '').trim();
  const paymentMode = body.paymentMethod === 'cod' ? 'COD' : 'Prepaid';
  const subtotal = Number(body.subtotal ?? body.total);
  const totalAmount = Number(body.total ?? body.subtotal);
  const rawItems = Array.isArray(body.items) ? body.items.slice(0, 20) : [];

  if (
    !orderNumber ||
    !customerName ||
    !address ||
    !/^[1-9][0-9]{5}$/.test(postalCode) ||
    phoneDigits.length !== 10
  ) {
    res.status(400).json({
      error: 'Order is missing a valid customer name, 10-digit phone, address, or 6-digit PIN.',
    });
    return;
  }
  if (!Number.isFinite(subtotal) || subtotal <= 0 || !Number.isFinite(totalAmount) || rawItems.length === 0) {
    res.status(400).json({
      error: 'Order must contain at least one valid item and positive total.',
    });
    return;
  }

  if (!isEkartConfigured()) {
    const testAwb = `EKT-TEST-${crypto.randomBytes(3).toString('hex').toUpperCase()}`;
    res.json({
      mode: 'sandbox',
      courier: 'Ekart',
      awb: testAwb,
      trackingValue: `Ekart · ${testAwb}`,
      message:
        'Test Ekart shipment created (Sandbox Mode). Add EKART_CLIENT_ID, EKART_USERNAME, and EKART_PASSWORD on the server for real pickups.',
    });
    return;
  }

  const cityParts = String(cityRaw)
    .split(',')
    .map((s: string) => s.trim())
    .filter(Boolean);
  const dropCity = cityParts[0] || cityRaw || 'India';
  const dropState = cityParts.length > 1 ? cityParts[cityParts.length - 1] : dropCity;
  const totalUnits = rawItems.reduce(
    (sum: number, item: Record<string, unknown>) =>
      sum + Math.max(1, Math.min(50, Math.round(Number(item.quantity) || 1))),
    0,
  );
  const productDesc = rawItems
    .map((item: Record<string, unknown>) => String(item.name || 'Handmade Bouquet').trim())
    .filter(Boolean)
    .join(', ')
    .slice(0, 180);
  const pickupAlias = process.env.EKART_PICKUP_LOCATION?.trim() || 'Primary';
  const sellerName = process.env.EKART_SELLER_NAME?.trim() || 'Clockit';

  const payload = {
    seller_name: sellerName,
    seller_address: pickupAlias,
    order_number: orderNumber,
    invoice_number: orderNumber,
    invoice_date: new Date().toISOString().slice(0, 10),
    consignee_name: customerName,
    consignee_alternate_phone: phoneDigits,
    products_desc: productDesc || 'Handmade Bouquet',
    payment_mode: paymentMode,
    category_of_goods: 'Gifts & Florals',
    total_amount: totalAmount,
    taxable_amount: subtotal,
    cod_amount: paymentMode === 'COD' ? totalAmount : 0,
    quantity: Math.max(1, totalUnits),
    weight: Math.round(Math.max(400, Math.min(10000, totalUnits * 450))),
    length: 35,
    height: 18,
    width: 20,
    drop_location: {
      name: customerName,
      address,
      city: dropCity,
      state: dropState,
      country: 'India',
      pin: Number(postalCode),
      phone: phoneDigits,
      email: customerEmail || 'orders@clockit.store',
    },
    pickup_location: {
      name: pickupAlias,
    },
    return_location: {
      name: pickupAlias,
    },
  };

  try {
    const token = await getEkartToken();
    const baseUrl = getEkartBaseUrl();
    const ekRes = await fetch(`${baseUrl}/api/v1/package/create`, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    const ekData = (await ekRes.json()) as {
      status?: boolean;
      tracking_id?: string;
      vendor?: string;
      remark?: string;
      message?: string;
      error?: string;
      barcodes?: {wbn?: string};
    };

    const trackingId = ekData.tracking_id?.trim() || ekData.barcodes?.wbn?.trim();
    if (!ekRes.ok || ekData.status === false || !trackingId) {
      res.status(502).json({
        error:
          ekData.remark ||
          ekData.message ||
          ekData.error ||
          'Ekart could not create this shipment. Verify your pickup location alias and order details.',
      });
      return;
    }

    res.json({
      mode: 'live',
      courier: 'Ekart',
      awb: trackingId,
      trackingValue: `Ekart · ${trackingId}`.slice(0, 80),
      message: `Booked with Ekart (${trackingId}).`,
    });
  } catch (err) {
    console.error('Ekart create-order error:', err);
    res.status(502).json({
      error: err instanceof Error ? err.message : 'Unable to reach Ekart Logistics right now.',
    });
  }
});

// Live Ekart tracking status proxy (validates AWB strictly)
apiApp.get('/api/shipping/track/:awb', async (req: Request, res: Response) => {
  const awb = String(req.params.awb || '').trim();
  if (!/^[a-zA-Z0-9_-]{4,40}$/.test(awb)) {
    res.status(400).json({error: 'Invalid Ekart tracking ID.'});
    return;
  }

  if (!isEkartConfigured() || awb.startsWith('EKT-TEST-')) {
    res.json({
      mode: 'sandbox',
      provider: 'ekart',
      awb,
      currentStatus: null,
      scans: [],
      message: 'Live Ekart scan updates require Ekart credentials on the server.',
    });
    return;
  }

  try {
    const token = await getEkartToken();
    const baseUrl = getEkartBaseUrl();
    const trackRes = await fetch(`${baseUrl}/api/v1/track/${encodeURIComponent(awb)}`, {
      headers: {Authorization: `Bearer ${token}`},
    });
    if (!trackRes.ok) {
      res.status(200).json({
        mode: 'live',
        provider: 'ekart',
        awb,
        currentStatus: 'Awaiting Ekart scan',
        scans: [],
      });
      return;
    }

    const data = (await trackRes.json()) as {
      track?: {
        status?: string;
        desc?: string;
        edd?: string;
        details?: Array<{
          status?: string;
          desc?: string;
          remark?: string;
          location?: string;
          hub_name?: string;
          ctime?: number | string;
          date?: string;
        }>;
      };
      status?: string;
      current_status?: string;
      edd?: string;
      scans?: Array<{
        date?: string;
        activity?: string;
        location?: string;
        status?: string;
        remark?: string;
      }>;
    };

    const rawDetails = data.track?.details ?? data.scans ?? [];
    const scans = rawDetails.slice(0, 6).map((s) => {
      const rawDate =
        'date' in s && s.date
          ? String(s.date)
          : 'ctime' in s && s.ctime
            ? new Date(Number(s.ctime)).toLocaleString('en-IN')
            : '';
      const rawActivity =
        ('desc' in s && s.desc) ||
        ('activity' in s && s.activity) ||
        ('remark' in s && s.remark) ||
        ('status' in s && s.status) ||
        'Shipment updated';
      const rawLocation =
        ('location' in s && s.location) || ('hub_name' in s && s.hub_name) || '';
      return {
        date: rawDate,
        activity: String(rawActivity),
        location: String(rawLocation),
      };
    });

    res.json({
      mode: 'live',
      provider: 'ekart',
      awb,
      currentStatus:
        data.track?.status || data.current_status || data.status || 'In Transit',
      edd: data.track?.edd || data.edd || null,
      scans,
    });
  } catch (err) {
    console.error('Ekart track error:', err);
    res.status(502).json({error: 'Unable to fetch live Ekart tracking scans right now.'});
  }
});

// Vercel Serverless Function entry point (also mounted directly by server.ts)
export default apiApp;
