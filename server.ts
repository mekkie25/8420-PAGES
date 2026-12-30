import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { INITIAL_MARKETPLACE_STATE } from './src/data/seedData.ts';
import { runSmartLocalSearch } from './src/utils/smartSearch.ts';
import type {
  AdminTelemetryPayload,
  BackendHealthSnapshot,
  CrashLogEntry,
  DailyTrafficPoint,
  IntegrationStatus,
  MarketplaceState,
  ProviderProfile,
  Review,
  SubscriptionBillingPlan,
  SubscriptionBillingPlanType,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '.data');
const DATA_FILE = path.join(DATA_DIR, 'marketplace-state.json');
const TELEMETRY_FILE = path.join(DATA_DIR, 'telemetry.json');
const FIREBASE_CONFIG_FILE = path.join(__dirname, 'firebase-applet-config.json');
const OWNER_ADMIN_EMAIL = 'mypostcodepages@gmail.com';
const SERVER_STARTED_AT = Date.now();

// In-memory HMAC secret for OTP hashing and sandbox checkout tokens
const SERVER_HMAC_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

interface OtpRecord {
  hash: string;
  expiresAt: number;
  attempts: number;
}

interface CheckoutRecord {
  id: string;
  providerId: string;
  gateway: 'paystack' | 'payfast' | 'yoco' | 'demo';
  amountZar: number;
  billingPlan: SubscriptionBillingPlan;
  status: 'pending' | 'paid';
  createdAt: number;
}

const otpStore = new Map<string, OtpRecord>();
const otpRateLimits = new Map<string, { count: number; windowStart: number }>();
const apiRateLimits = new Map<string, { count: number; windowStart: number }>();
const checkoutStore = new Map<string, CheckoutRecord>();

function checkRateLimit(key: string, maxRequests: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = apiRateLimits.get(key);
  if (!entry || now - entry.windowStart >= windowMs) {
    apiRateLimits.set(key, { count: 1, windowStart: now });
    return true;
  }
  if (entry.count >= maxRequests) {
    return false;
  }
  entry.count += 1;
  return true;
}

// Periodically prune expired OTPs, rate limit windows, and stale checkouts (>24h)
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of otpStore) {
    if (now > v.expiresAt) otpStore.delete(k);
  }
  for (const [k, v] of otpRateLimits) {
    if (now - v.windowStart > 30 * 60 * 1000) otpRateLimits.delete(k);
  }
  for (const [k, v] of apiRateLimits) {
    if (now - v.windowStart > 30 * 60 * 1000) apiRateLimits.delete(k);
  }
  for (const [k, v] of checkoutStore) {
    if (now - v.createdAt > 24 * 60 * 60 * 1000) checkoutStore.delete(k);
  }
}, 10 * 60 * 1000).unref();

function loadFallbackState(): MarketplaceState {
  try {
    if (fs.existsSync(DATA_FILE)) {
      const raw = fs.readFileSync(DATA_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as MarketplaceState;
      if (parsed && Array.isArray(parsed.providers) && Array.isArray(parsed.categories)) {
        return parsed;
      }
    }
  } catch {
    // Use seed defaults
  }
  return JSON.parse(JSON.stringify(INITIAL_MARKETPLACE_STATE)) as MarketplaceState;
}

const fallbackState: MarketplaceState = loadFallbackState();

interface StoredTrafficBucket {
  date: string;
  visits: number;
  visitorHashes: string[];
  apiErrors: number;
}

interface StoredTelemetry {
  dailyTraffic: Record<string, StoredTrafficBucket>;
  crashes: CrashLogEntry[];
  totalRequests: number;
  apiErrorCount: number;
  lastVisitAt?: string;
}

function loadTelemetry(): StoredTelemetry {
  try {
    if (fs.existsSync(TELEMETRY_FILE)) {
      const raw = fs.readFileSync(TELEMETRY_FILE, 'utf-8');
      const parsed = JSON.parse(raw) as Partial<StoredTelemetry>;
      return {
        dailyTraffic:
          parsed.dailyTraffic && typeof parsed.dailyTraffic === 'object'
            ? parsed.dailyTraffic
            : {},
        crashes: Array.isArray(parsed.crashes) ? parsed.crashes : [],
        totalRequests: Number(parsed.totalRequests) || 0,
        apiErrorCount: Number(parsed.apiErrorCount) || 0,
        ...(typeof parsed.lastVisitAt === 'string' ? { lastVisitAt: parsed.lastVisitAt } : {}),
      };
    }
  } catch {
    // Initialize fresh telemetry store
  }
  return {
    dailyTraffic: {},
    crashes: [],
    totalRequests: 0,
    apiErrorCount: 0,
  };
}

const telemetryStore: StoredTelemetry = loadTelemetry();
let telemetrySaveTimer: ReturnType<typeof setTimeout> | null = null;

function scheduleTelemetrySave(): void {
  if (telemetrySaveTimer) return;
  telemetrySaveTimer = setTimeout(() => {
    telemetrySaveTimer = null;
    try {
      if (!fs.existsSync(DATA_DIR)) {
        fs.mkdirSync(DATA_DIR, { recursive: true });
      }
      // Trim to last 90 days of traffic
      const sortedDates = Object.keys(telemetryStore.dailyTraffic).sort();
      if (sortedDates.length > 90) {
        for (const oldDate of sortedDates.slice(0, sortedDates.length - 90)) {
          delete telemetryStore.dailyTraffic[oldDate];
        }
      }
      fs.writeFileSync(TELEMETRY_FILE, JSON.stringify(telemetryStore, null, 2), 'utf-8');
    } catch (err) {
      console.error('Could not persist telemetry file:', err);
    }
  }, 400);
}

function getTodayDateKey(): string {
  return new Date().toISOString().slice(0, 10);
}

function getOrCreateTrafficBucket(dateKey: string): StoredTrafficBucket {
  if (!telemetryStore.dailyTraffic[dateKey]) {
    telemetryStore.dailyTraffic[dateKey] = {
      date: dateKey,
      visits: 0,
      visitorHashes: [],
      apiErrors: 0,
    };
  }
  return telemetryStore.dailyTraffic[dateKey];
}

function recordCrashEntry(input: {
  source: 'client' | 'server';
  severity?: 'crash' | 'error';
  message: string;
  stack?: string;
  path?: string;
}): CrashLogEntry {
  const cleanMsg = (input.message || 'Unknown error').trim().slice(0, 500);
  const cleanStack = input.stack ? input.stack.trim().slice(0, 1500) : undefined;
  const cleanPath = input.path ? input.path.trim().slice(0, 200) : undefined;
  const nowMs = Date.now();
  const timestamp = new Date(nowMs).toISOString();

  // Deduplicate identical crashes within 5 minutes
  const existing = telemetryStore.crashes.find(
    (c) =>
      c.source === input.source &&
      c.message === cleanMsg &&
      !c.resolved &&
      nowMs - c.timestampMs < 5 * 60 * 1000
  );
  if (existing) {
    existing.count += 1;
    existing.timestamp = timestamp;
    existing.timestampMs = nowMs;
    scheduleTelemetrySave();
    return existing;
  }

  const entry: CrashLogEntry = {
    id: `crash_${crypto.randomBytes(6).toString('hex')}`,
    source: input.source,
    severity: input.severity === 'error' ? 'error' : 'crash',
    message: cleanMsg,
    ...(cleanStack ? { stack: cleanStack } : {}),
    ...(cleanPath ? { path: cleanPath } : {}),
    resolved: false,
    timestamp,
    timestampMs: nowMs,
    count: 1,
  };

  telemetryStore.crashes.unshift(entry);
  if (telemetryStore.crashes.length > 100) {
    telemetryStore.crashes.length = 100;
  }
  scheduleTelemetrySave();
  return entry;
}

function loadFirebaseWebConfig(): { apiKey?: string; projectId?: string; firestoreDatabaseId?: string } {
  try {
    if (fs.existsSync(FIREBASE_CONFIG_FILE)) {
      return JSON.parse(fs.readFileSync(FIREBASE_CONFIG_FILE, 'utf-8')) as {
        apiKey?: string;
        projectId?: string;
        firestoreDatabaseId?: string;
      };
    }
  } catch {
    // Ignore parse error
  }
  return {};
}

async function verifyFirebaseBearer(
  req: express.Request
): Promise<{ ok: boolean; uid?: string; email?: string; emailVerified?: boolean; reason?: string }> {
  const authHeader = req.get('authorization') || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { ok: false, reason: 'Missing Authorization Bearer token.' };
  }
  const fbConfig = loadFirebaseWebConfig();
  if (!fbConfig.apiKey) {
    return { ok: false, reason: 'Firebase configuration missing on server.' };
  }
  try {
    const resp = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken: token }),
      }
    );
    if (!resp.ok) {
      return { ok: false, reason: 'Invalid or expired authentication session.' };
    }
    const payload = (await resp.json()) as {
      users?: Array<{ localId?: string; email?: string; emailVerified?: boolean }>;
    };
    const user = payload.users?.[0];
    if (!user?.localId) {
      return { ok: false, reason: 'Invalid authentication session.' };
    }
    return {
      ok: true,
      uid: user.localId,
      email: user.email?.toLowerCase() || '',
      emailVerified: user.emailVerified === true,
    };
  } catch {
    return { ok: false, reason: 'Could not verify authentication token.' };
  }
}

async function verifyOwnerAdminBearer(req: express.Request): Promise<{ ok: boolean; email?: string; reason?: string }> {
  const verified = await verifyFirebaseBearer(req);
  if (!verified.ok) {
    return { ok: false, reason: verified.reason };
  }
  if (!verified.emailVerified || verified.email !== OWNER_ADMIN_EMAIL.toLowerCase()) {
    return { ok: false, reason: 'Owner admin privileges required.' };
  }
  return { ok: true, email: verified.email };
}

function buildAdminTelemetryPayload(): AdminTelemetryPayload {
  const fbConfig = loadFirebaseWebConfig();
  const integration = getIntegrationStatus();
  const todayKey = getTodayDateKey();

  const last14Days: DailyTrafficPoint[] = [];
  for (let i = 13; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const bucket = telemetryStore.dailyTraffic[d];
    last14Days.push({
      date: d,
      visits: bucket?.visits || 0,
      uniqueVisitors: bucket?.visitorHashes?.length || 0,
      apiErrors: bucket?.apiErrors || 0,
    });
  }

  const allBuckets = Object.values(telemetryStore.dailyTraffic);
  const totalVisitsRecorded = allBuckets.reduce((sum, b) => sum + (b.visits || 0), 0);
  const activeDaysCount = Math.max(1, allBuckets.length);
  const avgVisitorsPerDay = Number((totalVisitsRecorded / activeDaysCount).toFixed(1));
  const dailyVisitorsToday = telemetryStore.dailyTraffic[todayKey]?.visits || 0;
  const unresolvedCrashCount = telemetryStore.crashes.filter((c) => !c.resolved).length;
  const totalCrashOccurrences = telemetryStore.crashes.reduce((sum, c) => sum + (c.count || 1), 0);

  const health: BackendHealthSnapshot = {
    serverConnected: true,
    uptimeSeconds: Math.round((Date.now() - SERVER_STARTED_AT) / 1000),
    startedAt: new Date(SERVER_STARTED_AT).toISOString(),
    nodeVersion: process.version,
    memoryMb: Math.round(process.memoryUsage().rss / (1024 * 1024)),
    totalRequests: telemetryStore.totalRequests,
    apiErrorCount: telemetryStore.apiErrorCount,
    crashCount: totalCrashOccurrences,
    unresolvedCrashCount,
    firestoreConfigured: Boolean(fbConfig.projectId && fbConfig.apiKey),
    smartSearchReady: true,
    payments: integration.payments,
    sms: integration.sms,
    dailyVisitorsToday,
    avgVisitorsPerDay,
    totalVisitsRecorded,
    ...(telemetryStore.lastVisitAt ? { lastVisitAt: telemetryStore.lastVisitAt } : {}),
  };

  return {
    health,
    traffic: last14Days,
    crashes: telemetryStore.crashes,
  };
}

function getIntegrationStatus(): IntegrationStatus {
  const paystackConfigured = Boolean(process.env.PAYSTACK_SECRET_KEY?.trim());
  const payfastConfigured = Boolean(
    process.env.PAYFAST_MERCHANT_ID?.trim() && process.env.PAYFAST_MERCHANT_KEY?.trim()
  );
  const yocoConfigured = Boolean(process.env.YOCO_SECRET_KEY?.trim());
  const twilioConfigured = Boolean(
    process.env.TWILIO_ACCOUNT_SID?.trim() &&
      process.env.TWILIO_AUTH_TOKEN?.trim() &&
      process.env.TWILIO_FROM_NUMBER?.trim()
  );
  const clickatellConfigured = Boolean(process.env.CLICKATELL_API_KEY?.trim());

  return {
    payments: {
      paystackConfigured,
      payfastConfigured,
      yocoConfigured,
      activeGateway: paystackConfigured
        ? 'paystack'
        : yocoConfigured
        ? 'yoco'
        : payfastConfigured
        ? 'payfast'
        : 'demo',
    },
    sms: {
      twilioConfigured,
      clickatellConfigured,
      activeSmsProvider: twilioConfigured
        ? 'twilio'
        : clickatellConfigured
        ? 'clickatell'
        : 'demo',
    },
  };
}

function normalizeZaPhone(raw: string): string {
  const digits = raw.replace(/[^\d+]/g, '');
  if (digits.startsWith('+27') && digits.length >= 11) {
    return digits;
  }
  if (digits.startsWith('27') && digits.length >= 11) {
    return `+${digits}`;
  }
  if (digits.startsWith('0') && digits.length >= 10) {
    return `+27${digits.slice(1)}`;
  }
  return digits;
}

function hashOtp(phone: string, code: string): string {
  return crypto
    .createHmac('sha256', SERVER_HMAC_SECRET)
    .update(`${phone}:${code}`)
    .digest('hex');
}

function safeEqualHex(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'hex');
  const bufB = Buffer.from(b, 'hex');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function buildPayFastSignature(params: Record<string, string>, passphrase?: string): string {
  const pairs: string[] = [];
  for (const [key, val] of Object.entries(params)) {
    if (val !== '') {
      pairs.push(`${key}=${encodeURIComponent(val.trim()).replace(/%20/g, '+')}`);
    }
  }
  let queryString = pairs.join('&');
  if (passphrase && passphrase.trim()) {
    queryString += `&passphrase=${encodeURIComponent(passphrase.trim()).replace(/%20/g, '+')}`;
  }
  return crypto.createHash('md5').update(queryString).digest('hex');
}

function getAppOrigin(req: express.Request): string {
  const configured = process.env.APP_URL;
  if (configured && configured !== 'MY_APP_URL' && /^https?:\/\//.test(configured)) {
    return configured.replace(/\/$/, '');
  }
  const proto = req.get('x-forwarded-proto') || req.protocol || 'https';
  const host = req.get('x-forwarded-host') || req.get('host') || 'localhost:3000';
  return `${proto}://${host}`;
}

async function sendRealSms(toPhone: string, body: string): Promise<'twilio' | 'clickatell' | 'demo'> {
  const sid = process.env.TWILIO_ACCOUNT_SID?.trim();
  const token = process.env.TWILIO_AUTH_TOKEN?.trim();
  const fromNumber = process.env.TWILIO_FROM_NUMBER?.trim();

  if (sid && token && fromNumber) {
    const auth = Buffer.from(`${sid}:${token}`).toString('base64');
    const form = new URLSearchParams({
      To: toPhone,
      From: fromNumber,
      Body: body,
    });
    const resp = await fetch(`https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(sid)}/Messages.json`, {
      method: 'POST',
      headers: {
        Authorization: `Basic ${auth}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: form.toString(),
    });
    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`Twilio SMS error (${resp.status}): ${text.slice(0, 140)}`);
    }
    return 'twilio';
  }

  const clickatellKey = process.env.CLICKATELL_API_KEY?.trim();
  if (clickatellKey) {
    const resp = await fetch('https://platform.clickatell.com/messages', {
      method: 'POST',
      headers: {
        Authorization: clickatellKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({
        content: body,
        to: [toPhone.replace(/^\+/, '')],
      }),
    });
    if (!resp.ok) {
      const text = await resp.text();
      throw new Error(`Clickatell SMS error (${resp.status}): ${text.slice(0, 140)}`);
    }
    return 'clickatell';
  }

  return 'demo';
}

async function startServer() {
  const app = express();
  app.use(express.json({
    limit: '4mb',
    verify: (req, _res, buf) => {
      (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
    },
  }));
  app.use(express.urlencoded({ extended: true }));

  // Request & error telemetry middleware for /api/*
  app.use('/api', (req, res, next) => {
    telemetryStore.totalRequests += 1;
    res.on('finish', () => {
      if (res.statusCode >= 500) {
        telemetryStore.apiErrorCount += 1;
        const bucket = getOrCreateTrafficBucket(getTodayDateKey());
        bucket.apiErrors += 1;
      }
      scheduleTelemetrySave();
    });
    next();
  });

  // Integration status (safe boolean flags only)
  app.get('/api/integrations/status', (_req, res) => {
    res.json(getIntegrationStatus());
  });

  // Record a site visit (hashed visitor ID, zero raw PII)
  app.post('/api/telemetry/visit', (req, res) => {
    const ipKey = `visit:${req.ip || 'unknown'}`;
    if (!checkRateLimit(ipKey, 30, 60 * 1000)) {
      res.status(429).json({ error: 'Too many requests.' });
      return;
    }
    const rawVisitorId =
      typeof req.body?.visitorId === 'string' && req.body.visitorId.trim()
        ? req.body.visitorId.trim().slice(0, 80)
        : req.ip || 'anon';
    const dateKey = getTodayDateKey();
    const bucket = getOrCreateTrafficBucket(dateKey);
    bucket.visits += 1;
    const visitorHash = crypto
      .createHmac('sha256', SERVER_HMAC_SECRET)
      .update(`${dateKey}:${rawVisitorId}`)
      .digest('hex')
      .slice(0, 24);
    if (!bucket.visitorHashes.includes(visitorHash) && bucket.visitorHashes.length < 5000) {
      bucket.visitorHashes.push(visitorHash);
    }
    telemetryStore.lastVisitAt = new Date().toISOString();
    scheduleTelemetrySave();
    res.json({ ok: true, date: dateKey });
  });

  // Record a client or runtime crash/error report
  app.post('/api/telemetry/crash', (req, res) => {
    const ipKey = `crash:${req.ip || 'unknown'}`;
    if (!checkRateLimit(ipKey, 20, 60 * 1000)) {
      res.status(429).json({ error: 'Too many crash reports.' });
      return;
    }
    const message = typeof req.body?.message === 'string' ? req.body.message.trim() : '';
    if (!message) {
      res.status(400).json({ error: 'Crash message is required.' });
      return;
    }
    const stack = typeof req.body?.stack === 'string' ? req.body.stack : undefined;
    const reqPath = typeof req.body?.path === 'string' ? req.body.path : undefined;
    const severity = req.body?.severity === 'error' ? 'error' : 'crash';
    const entry = recordCrashEntry({
      source: 'client',
      severity,
      message,
      stack,
      path: reqPath,
    });
    res.status(201).json({ ok: true, id: entry.id });
  });

  // Authenticated Website Owner telemetry, health, traffic, and crash feed
  app.get('/api/admin/telemetry', async (req, res) => {
    const authCheck = await verifyOwnerAdminBearer(req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.reason || 'Forbidden' });
      return;
    }
    res.json(buildAdminTelemetryPayload());
  });

  app.post('/api/admin/telemetry/crashes/:id/resolve', async (req, res) => {
    const authCheck = await verifyOwnerAdminBearer(req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.reason || 'Forbidden' });
      return;
    }
    const target = telemetryStore.crashes.find((c) => c.id === req.params.id);
    if (!target) {
      res.status(404).json({ error: 'Crash entry not found.' });
      return;
    }
    target.resolved = true;
    scheduleTelemetrySave();
    res.json(buildAdminTelemetryPayload());
  });

  app.post('/api/admin/telemetry/crashes/clear', async (req, res) => {
    const authCheck = await verifyOwnerAdminBearer(req);
    if (!authCheck.ok) {
      res.status(403).json({ error: authCheck.reason || 'Forbidden' });
      return;
    }
    const onlyResolved = req.body?.onlyResolved !== false;
    telemetryStore.crashes = onlyResolved
      ? telemetryStore.crashes.filter((c) => !c.resolved)
      : [];
    scheduleTelemetrySave();
    res.json(buildAdminTelemetryPayload());
  });

  // Fallback initial state endpoint
  app.get('/api/state', (_req, res) => {
    res.json(fallbackState);
  });

  // Smart local service search (zero external API keys; matches phrases, synonyms & profile details)
  app.post('/api/search', (req, res) => {
    const query = typeof req.body?.query === 'string' ? req.body.query.trim() : '';
    if (!query || query.length > 300) {
      res.status(400).json({ error: 'Please type what you need help with (under 300 characters).' });
      return;
    }

    const inputProviders = Array.isArray(req.body?.providers)
      ? (req.body.providers as ProviderProfile[])
      : fallbackState.providers;
    const inputReviews = Array.isArray(req.body?.reviews)
      ? (req.body.reviews as Review[])
      : fallbackState.reviews;
    const inputCategories = Array.isArray(req.body?.categories)
      ? (req.body.categories as string[])
      : fallbackState.categories;

    const result = runSmartLocalSearch({
      query,
      providers: inputProviders,
      reviews: inputReviews,
      categories: inputCategories,
    });

    res.json(result);
  });

  // SMS Verification: Send OTP via Twilio, Clickatell, or clear Demo fallback
  app.post('/api/sms/send-otp', async (req, res) => {
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const phone = normalizeZaPhone(rawPhone);
    if (phone.length < 10 || phone.length > 16) {
      res.status(400).json({ error: 'Please enter a valid South African cellphone number.' });
      return;
    }

    const now = Date.now();
    const ipKey = `otp_ip:${req.ip || 'unknown'}`;
    if (!checkRateLimit(ipKey, 10, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many SMS requests from this connection. Please wait a few minutes.' });
      return;
    }
    const rate = otpRateLimits.get(phone);
    if (rate && now - rate.windowStart < 10 * 60 * 1000 && rate.count >= 5) {
      res.status(429).json({ error: 'Too many SMS codes requested. Please wait a few minutes.' });
      return;
    }
    otpRateLimits.set(phone, {
      count: rate && now - rate.windowStart < 10 * 60 * 1000 ? rate.count + 1 : 1,
      windowStart: rate && now - rate.windowStart < 10 * 60 * 1000 ? rate.windowStart : now,
    });

    const code = String(crypto.randomInt(100000, 999999));
    otpStore.set(phone, {
      hash: hashOtp(phone, code),
      expiresAt: now + 10 * 60 * 1000,
      attempts: 0,
    });

    try {
      const providerUsed = await sendRealSms(
        phone,
        `8420 Pages: Your Postmasburg provider verification code is ${code}. Valid for 10 minutes.`
      );
      if (providerUsed === 'demo') {
        res.json({
          sent: true,
          mode: 'demo',
          normalizedPhone: phone,
          demoCode: code,
          message: 'SMS gateway keys are not set yet — use the demo code shown on screen.',
        });
      } else {
        res.json({
          sent: true,
          mode: providerUsed,
          normalizedPhone: phone,
          message: `Verification SMS sent to ${phone} via ${providerUsed}.`,
        });
      }
    } catch (err) {
      res.status(502).json({
        error: err instanceof Error ? err.message : 'Could not send SMS right now.',
      });
    }
  });

  // SMS Verification: Check OTP
  app.post('/api/sms/verify-otp', (req, res) => {
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const code = typeof req.body?.code === 'string' ? req.body.code.trim() : '';
    const phone = normalizeZaPhone(rawPhone);

    const record = otpStore.get(phone);
    if (!record) {
      res.status(400).json({ error: 'Please request a verification code first.' });
      return;
    }
    if (Date.now() > record.expiresAt) {
      otpStore.delete(phone);
      res.status(400).json({ error: 'That code expired. Please request a new SMS code.' });
      return;
    }
    if (record.attempts >= 5) {
      otpStore.delete(phone);
      res.status(429).json({ error: 'Too many wrong attempts. Request a new SMS code.' });
      return;
    }

    const candidateHash = hashOtp(phone, code);
    if (!safeEqualHex(candidateHash, record.hash)) {
      record.attempts += 1;
      res.status(400).json({ error: 'Incorrect SMS code. Please double-check and try again.' });
      return;
    }

    otpStore.delete(phone);
    res.json({ verified: true, normalizedPhone: phone });
  });

  // SMS Job Alert Notification (when Twilio or Clickatell is connected)
  app.post('/api/sms/notify', async (req, res) => {
    const auth = await verifyFirebaseBearer(req);
    if (!auth.ok || !auth.uid) {
      res.status(401).json({ error: 'Sign in required to send job alert SMS.' });
      return;
    }
    if (!checkRateLimit(`sms_notify:${auth.uid}`, 10, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'SMS alert limit reached. Please wait a few minutes.' });
      return;
    }
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 160) : '';
    if (!rawPhone || !message) {
      res.status(400).json({ error: 'Phone and message are required.' });
      return;
    }
    const phone = normalizeZaPhone(rawPhone);
    if (phone.length < 10 || phone.length > 16) {
      res.status(400).json({ error: 'Invalid destination cellphone number.' });
      return;
    }
    try {
      const mode = await sendRealSms(phone, message);
      res.json({ sent: mode !== 'demo', mode });
    } catch (err) {
      res.json({
        sent: false,
        mode: 'error',
        warning: err instanceof Error ? err.message : 'SMS alert skipped',
      });
    }
  });

  // South African Payments: Create PayFast or Yoco Checkout
  function normalizeCheckoutBillingPlan(
    raw: unknown,
    amountZar: number
  ): SubscriptionBillingPlan {
    const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<SubscriptionBillingPlan>;
    const planType: SubscriptionBillingPlanType =
      obj.planType === 'monthly_recurring' || obj.planType === 'multi_month'
        ? obj.planType
        : 'one_off';
    const months =
      planType === 'multi_month'
        ? Math.max(2, Math.min(24, Math.round(Number(obj.months) || 3)))
        : 1;
    const plan: SubscriptionBillingPlan = {
      planType,
      months,
      totalAmountZar: amountZar,
    };
    if (planType === 'monthly_recurring') {
      const rawDay = Number(obj.billingDayOfMonth);
      plan.billingDayOfMonth = Number.isFinite(rawDay)
        ? Math.max(1, Math.min(28, Math.round(rawDay)))
        : 1;
    }
    if (typeof obj.acceptedTermsAt === 'string' && obj.acceptedTermsAt.trim()) {
      plan.acceptedTermsAt = obj.acceptedTermsAt.trim().slice(0, 40);
    }
    return plan;
  }

  function getNextPayFastBillingDate(dayOfMonth: number): string {
    const safeDay = Math.max(1, Math.min(28, Math.round(dayOfMonth)));
    // Use Africa/Johannesburg (+02:00) calendar date
    const nowZa = new Date(Date.now() + 2 * 60 * 60 * 1000);
    let year = nowZa.getUTCFullYear();
    let month = nowZa.getUTCMonth();
    if (nowZa.getUTCDate() > safeDay) {
      month += 1;
      if (month > 11) {
        month = 0;
        year += 1;
      }
    }
    const mm = String(month + 1).padStart(2, '0');
    const dd = String(safeDay).padStart(2, '0');
    return `${year}-${mm}-${dd}`;
  }

  app.post('/api/payments/create-checkout', async (req, res) => {
    if (!checkRateLimit(`checkout:${req.ip || 'unknown'}`, 20, 10 * 60 * 1000)) {
      res.status(429).json({ error: 'Too many checkout attempts. Please wait a minute and try again.' });
      return;
    }
    const providerId = typeof req.body?.providerId === 'string' ? req.body.providerId.trim() : '';
    const businessName =
      typeof req.body?.businessName === 'string' ? req.body.businessName.trim().slice(0, 80) : '8420 Business';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim().slice(0, 160) : '';
    const rawAmount = Number(req.body?.amountZar);
    if (!Number.isFinite(rawAmount) || rawAmount < 10 || rawAmount > 100000) {
      res.status(400).json({ error: 'Invalid checkout amount.' });
      return;
    }
    const envMinMonthly = Number(process.env.SUBSCRIPTION_MONTHLY_PRICE_ZAR);
    const amountZar = Math.round(rawAmount);
    const billingPlan = normalizeCheckoutBillingPlan(req.body?.billingPlan, amountZar);
    if (Number.isFinite(envMinMonthly) && envMinMonthly >= 10) {
      const expectedMinimum = Math.round(envMinMonthly) * billingPlan.months;
      if (amountZar < expectedMinimum) {
        res.status(400).json({ error: 'Checkout amount does not match the selected plan price.' });
        return;
      }
    }
    const requestedGateway = req.body?.gateway as 'paystack' | 'payfast' | 'yoco' | 'auto' | undefined;

    if (!providerId || !/^[a-zA-Z0-9_-]{1,128}$/.test(providerId)) {
      res.status(400).json({ error: 'Provider ID is required to start checkout.' });
      return;
    }

    const status = getIntegrationStatus().payments;
    const origin = getAppOrigin(req);
    const checkoutId = `chk_${crypto.randomBytes(10).toString('hex')}`;

    const usePaystack =
      (requestedGateway === 'paystack' ||
        (requestedGateway !== 'yoco' &&
          requestedGateway !== 'payfast' &&
          status.activeGateway === 'paystack')) &&
      status.paystackConfigured;
    const useYoco =
      !usePaystack &&
      (requestedGateway === 'yoco' ||
        (requestedGateway !== 'payfast' && status.activeGateway === 'yoco')) &&
      status.yocoConfigured;
    const usePayFast =
      !usePaystack &&
      !useYoco &&
      (requestedGateway === 'payfast' || requestedGateway !== 'yoco') &&
      status.payfastConfigured;

    if (usePaystack) {
      try {
        const paystackKey = process.env.PAYSTACK_SECRET_KEY!.trim();
        const customerEmail = email && email.includes('@') ? email : 'mypostcodepages@gmail.com';
        const planCode =
          billingPlan.planType === 'monthly_recurring'
            ? process.env.PAYSTACK_MONTHLY_PLAN_CODE?.trim()
            : '';
        const initBody: Record<string, unknown> = {
          email: customerEmail,
          amount: amountZar * 100,
          currency: 'ZAR',
          reference: checkoutId,
          callback_url: `${origin}/?payment=success&gateway=paystack&providerId=${encodeURIComponent(providerId)}&checkoutId=${checkoutId}`,
          metadata: {
            providerId,
            checkoutId,
            businessName,
            planType: billingPlan.planType,
            months: billingPlan.months,
            amountZar,
            ...(billingPlan.billingDayOfMonth
              ? { billingDayOfMonth: billingPlan.billingDayOfMonth }
              : {}),
          },
        };
        if (planCode) {
          initBody.plan = planCode;
        }
        const psResp = await fetch('https://api.paystack.co/transaction/initialize', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${paystackKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(initBody),
        });
        const psData = (await psResp.json()) as {
          status?: boolean;
          message?: string;
          data?: { authorization_url?: string; reference?: string };
        };
        if (!psResp.ok || !psData.status || !psData.data?.authorization_url) {
          throw new Error(psData.message || 'Paystack checkout initialization failed.');
        }
        checkoutStore.set(checkoutId, {
          id: psData.data.reference || checkoutId,
          providerId,
          gateway: 'paystack',
          amountZar,
          billingPlan,
          status: 'pending',
          createdAt: Date.now(),
        });
        res.json({
          mode: 'paystack_redirect',
          checkoutId: psData.data.reference || checkoutId,
          checkoutUrl: psData.data.authorization_url,
          amountZar,
          billingPlan,
        });
        return;
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Paystack checkout request failed.',
        });
        return;
      }
    }

    if (useYoco) {
      try {
        const yocoResp = await fetch('https://payments.yoco.com/api/checkouts', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${process.env.YOCO_SECRET_KEY!.trim()}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            amount: amountZar * 100,
            currency: 'ZAR',
            successUrl: `${origin}/?payment=success&gateway=yoco&providerId=${encodeURIComponent(providerId)}&checkoutId=${checkoutId}`,
            cancelUrl: `${origin}/?payment=cancelled&providerId=${encodeURIComponent(providerId)}`,
            metadata: {
              providerId,
              checkoutId,
              businessName,
              planType: billingPlan.planType,
              months: String(billingPlan.months),
            },
          }),
        });
        const data = (await yocoResp.json()) as { id?: string; redirectUrl?: string; message?: string };
        if (!yocoResp.ok || !data.redirectUrl) {
          throw new Error(data.message || 'Yoco checkout creation failed.');
        }
        checkoutStore.set(checkoutId, {
          id: data.id || checkoutId,
          providerId,
          gateway: 'yoco',
          amountZar,
          billingPlan,
          status: 'pending',
          createdAt: Date.now(),
        });
        res.json({
          mode: 'yoco_redirect',
          checkoutId,
          yocoCheckoutId: data.id,
          checkoutUrl: data.redirectUrl,
          amountZar,
          billingPlan,
        });
        return;
      } catch (err) {
        res.status(502).json({
          error: err instanceof Error ? err.message : 'Yoco checkout request failed.',
        });
        return;
      }
    }

    if (usePayFast) {
      const isSandbox = process.env.PAYFAST_SANDBOX !== 'false';
      const actionUrl = isSandbox
        ? 'https://sandbox.payfast.co.za/eng/process'
        : 'https://www.payfast.co.za/eng/process';

      const planDescriptor =
        billingPlan.planType === 'monthly_recurring'
          ? 'Monthly Recurring'
          : billingPlan.planType === 'multi_month'
          ? `${billingPlan.months}-Month Advance`
          : '1-Month Pass';

      const buyerEmail = email || process.env.PAYFAST_FALLBACK_EMAIL?.trim() || '';
      const formFields: Record<string, string> = {
        merchant_id: process.env.PAYFAST_MERCHANT_ID!.trim(),
        merchant_key: process.env.PAYFAST_MERCHANT_KEY!.trim(),
        return_url: `${origin}/?payment=success&gateway=payfast&providerId=${encodeURIComponent(providerId)}&checkoutId=${checkoutId}`,
        cancel_url: `${origin}/?payment=cancelled&providerId=${encodeURIComponent(providerId)}`,
        notify_url: `${origin}/api/payments/payfast-itn`,
        ...(buyerEmail ? { email_address: buyerEmail } : {}),
        m_payment_id: checkoutId,
        amount: amountZar.toFixed(2),
        item_name: `8420 Pages (${planDescriptor}) - ${businessName}`.slice(0, 95),
        ...(billingPlan.planType === 'monthly_recurring'
          ? {
              subscription_type: '1',
              billing_date: getNextPayFastBillingDate(billingPlan.billingDayOfMonth || 1),
              recurring_amount: amountZar.toFixed(2),
              frequency: '3',
              cycles: '0',
            }
          : {}),
      };
      formFields.signature = buildPayFastSignature(formFields, process.env.PAYFAST_PASSPHRASE);

      checkoutStore.set(checkoutId, {
        id: checkoutId,
        providerId,
        gateway: 'payfast',
        amountZar,
        billingPlan,
        status: 'pending',
        createdAt: Date.now(),
      });

      res.json({
        mode: 'payfast_form',
        checkoutId,
        actionUrl,
        formFields,
        amountZar,
        billingPlan,
      });
      return;
    }

    // Sandbox Demo checkout when PayFast/Yoco keys aren't connected yet
    checkoutStore.set(checkoutId, {
      id: checkoutId,
      providerId,
      gateway: 'demo',
      amountZar,
      billingPlan,
      status: 'pending',
      createdAt: Date.now(),
    });
    res.json({
      mode: 'sandbox_demo',
      checkoutId,
      amountZar,
      billingPlan,
      message: 'PayFast / Yoco keys are not configured yet — running sandbox demo payment.',
    });
  });

  // Verify checkout completion (live Paystack, Yoco, PayFast ITN status, or sandbox confirmation)
  app.post('/api/payments/verify-checkout', async (req, res) => {
    const checkoutId = typeof req.body?.checkoutId === 'string' ? req.body.checkoutId.trim() : '';
    const requestedGateway = typeof req.body?.gateway === 'string' ? req.body.gateway.trim() : '';
    if (!checkoutId || !/^[a-zA-Z0-9_-]{4,128}$/.test(checkoutId)) {
      res.status(400).json({ error: 'Valid checkout reference is required.' });
      return;
    }

    const record = checkoutStore.get(checkoutId);

    // Direct stateless Paystack verification works even if the server restarted after redirect
    if (
      (record?.gateway === 'paystack' || (!record && requestedGateway === 'paystack')) &&
      process.env.PAYSTACK_SECRET_KEY?.trim()
    ) {
      try {
        const psResp = await fetch(
          `https://api.paystack.co/transaction/verify/${encodeURIComponent(checkoutId)}`,
          {
            headers: {
              Authorization: `Bearer ${process.env.PAYSTACK_SECRET_KEY.trim()}`,
            },
          }
        );
        const psJson = (await psResp.json()) as {
          status?: boolean;
          data?: {
            status?: string;
            amount?: number;
            currency?: string;
            metadata?: {
              providerId?: string;
              planType?: SubscriptionBillingPlanType;
              months?: number;
              amountZar?: number;
              billingDayOfMonth?: number;
            };
          };
        };
        const tx = psJson.data;
        const paidZar = typeof tx?.amount === 'number' ? Math.round(tx.amount / 100) : 0;
        const expectedAmount = record?.amountZar ?? (Number(tx?.metadata?.amountZar) || 0);
        const amountOk = !expectedAmount || Math.abs(paidZar - expectedAmount) <= 1;
        const verified =
          psResp.ok &&
          psJson.status === true &&
          tx?.status === 'success' &&
          tx?.currency === 'ZAR' &&
          paidZar >= 1 &&
          amountOk;

        if (verified && record) {
          record.status = 'paid';
        }
        const metaPlan = tx?.metadata?.planType
          ? normalizeCheckoutBillingPlan(
              {
                planType: tx.metadata.planType,
                months: tx.metadata.months,
                billingDayOfMonth: tx.metadata.billingDayOfMonth,
              },
              paidZar || record?.amountZar || 149
            )
          : record?.billingPlan;
        res.json({
          verified,
          providerId: record?.providerId || tx?.metadata?.providerId || '',
          gateway: 'paystack',
          amountZar: paidZar || record?.amountZar || 0,
          ...(metaPlan ? { billingPlan: metaPlan } : {}),
        });
        return;
      } catch {
        res.status(502).json({
          verified: false,
          gateway: 'paystack',
          error: 'Could not reach Paystack to verify this transaction.',
        });
        return;
      }
    }

    if (!record) {
      res.status(404).json({ error: 'Checkout session not found or expired.' });
      return;
    }

    if (record.gateway === 'yoco' && process.env.YOCO_SECRET_KEY) {
      try {
        const resp = await fetch(
          `https://payments.yoco.com/api/checkouts/${encodeURIComponent(record.id)}`,
          {
            headers: {
              Authorization: `Bearer ${process.env.YOCO_SECRET_KEY.trim()}`,
            },
          }
        );
        const data = (await resp.json()) as { status?: string };
        if (resp.ok && (data.status === 'completed' || data.status === 'succeeded')) {
          record.status = 'paid';
        }
      } catch {
        // Leave pending if upstream check fails
      }
      res.json({
        verified: record.status === 'paid',
        providerId: record.providerId,
        gateway: 'yoco',
        amountZar: record.amountZar,
        billingPlan: record.billingPlan,
      });
      return;
    }

    if (record.gateway === 'payfast') {
      res.json({
        verified: record.status === 'paid',
        providerId: record.providerId,
        gateway: 'payfast',
        amountZar: record.amountZar,
        billingPlan: record.billingPlan,
      });
      return;
    }

    // Sandbox demo verification (disabled automatically once live payment keys are configured)
    const liveStatus = getIntegrationStatus().payments;
    if (
      liveStatus.paystackConfigured ||
      liveStatus.payfastConfigured ||
      liveStatus.yocoConfigured ||
      process.env.DISABLE_DEMO_PAYMENTS === 'true'
    ) {
      res.status(403).json({
        verified: false,
        error: 'Demo checkout verification is disabled when live payments are enabled.',
      });
      return;
    }
    record.status = 'paid';
    res.json({
      verified: true,
      providerId: record.providerId,
      gateway: 'demo',
      amountZar: record.amountZar,
      billingPlan: record.billingPlan,
    });
  });

  // Paystack webhook with HMAC-SHA512 signature & amount verification
  app.post('/api/payments/paystack-webhook', (req, res) => {
    const secret = process.env.PAYSTACK_SECRET_KEY?.trim();
    if (!secret) {
      res.status(503).send('Paystack secret key not configured');
      return;
    }
    const sigHeader = (req.get('x-paystack-signature') || '').trim().toLowerCase();
    const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody;
    if (!rawBody || !sigHeader) {
      res.status(400).send('Missing signature');
      return;
    }
    const expected = crypto.createHmac('sha512', secret).update(rawBody).digest('hex').toLowerCase();
    if (!safeEqualHex(sigHeader, expected)) {
      res.status(401).send('Invalid Paystack signature');
      return;
    }
    const event = req.body as {
      event?: string;
      data?: { reference?: string; amount?: number; currency?: string };
    };
    if (event?.event === 'charge.success' && event.data?.reference) {
      const record = checkoutStore.get(event.data.reference);
      if (record) {
        const paidCents = event.data.amount;
        if (
          event.data.currency === 'ZAR' &&
          typeof paidCents === 'number' &&
          Math.abs(paidCents - record.amountZar * 100) <= 100
        ) {
          record.status = 'paid';
        }
      }
    }
    res.status(200).send('OK');
  });

  // PayFast ITN webhook with signature, merchant, amount, and live server-to-server validation
  app.post('/api/payments/payfast-itn', async (req, res) => {
    const payload = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<string, string>;
    const receivedSig = String(payload.signature || '');
    const withoutSig: Record<string, string> = {};
    for (const [k, v] of Object.entries(payload)) {
      if (k !== 'signature') withoutSig[k] = String(v);
    }
    const expectedSig = buildPayFastSignature(withoutSig, process.env.PAYFAST_PASSPHRASE);
    if (!receivedSig || !safeEqualHex(receivedSig.toLowerCase(), expectedSig.toLowerCase())) {
      res.status(400).send('Invalid signature');
      return;
    }
    const expectedMerchantId = process.env.PAYFAST_MERCHANT_ID?.trim();
    if (expectedMerchantId && String(payload.merchant_id || '').trim() !== expectedMerchantId) {
      res.status(400).send('Invalid merchant');
      return;
    }
    const checkoutId = String(payload.m_payment_id || '').trim();
    const record = checkoutStore.get(checkoutId);
    if (record && payload.payment_status === 'COMPLETE') {
      const amountGross = Number(payload.amount_gross);
      if (!Number.isFinite(amountGross) || Math.abs(amountGross - record.amountZar) > 0.01) {
        res.status(400).send('Amount mismatch');
        return;
      }
      const isSandbox = process.env.PAYFAST_SANDBOX !== 'false';
      if (!isSandbox) {
        try {
          const validateBody = new URLSearchParams(withoutSig).toString();
          const validateResp = await fetch('https://www.payfast.co.za/eng/query/validate', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: validateBody,
          });
          const validateText = (await validateResp.text()).trim();
          if (!validateResp.ok || validateText !== 'VALID') {
            res.status(400).send('ITN validation failed');
            return;
          }
        } catch {
          res.status(502).send('ITN validation unavailable');
          return;
        }
      }
      record.status = 'paid';
    }
    res.status(200).send('OK');
  });

  // Yoco webhook with HMAC-SHA256, replay-window, and amount verification
  app.post('/api/payments/yoco-webhook', (req, res) => {
    const secret = process.env.YOCO_WEBHOOK_SECRET?.trim();
    if (!secret) {
      res.status(503).send('Webhook secret not configured');
      return;
    }
    const sigHeader = req.get('webhook-signature') || '';
    const tsHeader = req.get('webhook-timestamp') || '';
    const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody;
    if (!rawBody || !sigHeader) {
      res.status(400).send('Missing signature');
      return;
    }
    if (tsHeader) {
      const tsNum = Number(tsHeader);
      const nowSec = Math.floor(Date.now() / 1000);
      if (!Number.isFinite(tsNum) || Math.abs(nowSec - tsNum) > 300) {
        res.status(401).send('Expired webhook timestamp');
        return;
      }
    }
    const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('base64');
    const providedParts = sigHeader.split(' ').map((p) => p.replace(/^v1,/, ''));
    const valid = providedParts.some((candidate) => {
      const a = Buffer.from(candidate);
      const b = Buffer.from(expected);
      return a.length === b.length && crypto.timingSafeEqual(a, b);
    });
    if (!valid) {
      res.status(401).send('Invalid webhook signature');
      return;
    }
    const event = req.body as {
      type?: string;
      payload?: { amount?: number; metadata?: { checkoutId?: string } };
    };
    const checkoutId = event?.payload?.metadata?.checkoutId;
    if (event?.type === 'payment.succeeded' && checkoutId) {
      const record = checkoutStore.get(checkoutId);
      if (record) {
        const paidCents = event.payload?.amount;
        if (typeof paidCents === 'number' && Math.abs(paidCents - record.amountZar * 100) > 1) {
          res.status(400).send('Amount mismatch');
          return;
        }
        record.status = 'paid';
      }
    }
    res.status(200).send('OK');
  });

  // Guide Chatbot Status & Gemini API Route
  const ALLOWED_GUIDE_VIEWS = new Set([
    'home',
    'products',
    'emergency',
    'saved',
    'notifications',
    'messages',
    'customer',
    'onboarding',
  ]);

  app.get('/api/guide-chat/status', (_req, res) => {
    const configured = Boolean(process.env.GEMINI_API_KEY?.trim());
    res.json({ configured });
  });

  app.post('/api/guide-chat', async (req, res) => {
    if (!checkRateLimit(`guide:${req.ip || 'unknown'}`, 20, 60 * 1000)) {
      res.status(429).json({
        error: 'Too many guide messages in a row. Please wait a minute and try again.',
      });
      return;
    }
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'Live AI chat is not enabled yet because GEMINI_API_KEY is not configured on the server. Use the big quick-shortcut buttons above to jump straight to any section.',
      });
      return;
    }

    const message =
      typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 1000) : '';
    const currentView =
      typeof req.body?.currentView === 'string' ? req.body.currentView.trim().slice(0, 40) : 'home';
    const history = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];

    if (!message) {
      res.status(400).json({ error: 'Please type a question first.' });
      return;
    }

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const historyText = history
        .map((h: { role?: unknown; text?: unknown }) => {
          const roleLabel = h?.role === 'user' ? 'User' : 'Guide';
          const text = typeof h?.text === 'string' ? h.text.trim().slice(0, 400) : '';
          return text ? `${roleLabel}: ${text}` : '';
        })
        .filter(Boolean)
        .join('\n');

      const prompt = [
        `Current section the user is viewing: ${currentView}`,
        historyText ? `Recent conversation:\n${historyText}` : '',
        `User question: ${message}`,
      ]
        .filter(Boolean)
        .join('\n\n');

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          systemInstruction:
            'You are a friendly, patient website guide for 8420 Pages (a local trade services directory, Buy & Sell marketplace, and Emergency directory for Postmasburg 8420 and surrounding Northern Cape towns). Write clear, plain, short sentences suitable for any age (including an 85-year-old resident). You understand English, Afrikaans, isiXhosa, and isiZulu questions and reply in the user language when clear, otherwise simple English. Never invent phone numbers or prices. Explain which tab/button to tap and optionally set suggestedView to one of: home (Services directory), products (Buy & Sell marketplace), emergency (Postmasburg 8420 & SA Emergency numbers), saved (Saved profiles, numbers & past engagements), notifications (Notifications & similar-item watch alerts), messages (In-app chat inbox), customer (My Bookings & quote requests), onboarding (List Your Business). Keep replies under 3 short sentences.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              reply: {
                type: Type.STRING,
                description: 'Plain, warm answer in 1 to 3 short sentences.',
              },
              suggestedView: {
                type: Type.STRING,
                description:
                  'Optional single view ID to suggest: home, products, emergency, saved, notifications, messages, customer, or onboarding.',
              },
            },
          },
        },
      });

      const raw = (response.text ?? '').trim();
      let parsed: { reply?: unknown; suggestedView?: unknown } = {};
      try {
        parsed = JSON.parse(raw) as { reply?: unknown; suggestedView?: unknown };
      } catch {
        parsed = { reply: raw };
      }

      const reply =
        typeof parsed.reply === 'string' && parsed.reply.trim()
          ? parsed.reply.trim()
          : 'Tap one of the shortcut buttons above to jump straight to Services, Buy & Sell, Emergency numbers, or Saved items.';
      const suggestedViewRaw =
        typeof parsed.suggestedView === 'string' ? parsed.suggestedView.trim() : '';
      const suggestedView = ALLOWED_GUIDE_VIEWS.has(suggestedViewRaw)
        ? suggestedViewRaw
        : undefined;

      res.json({ reply, ...(suggestedView ? { suggestedView } : {}) });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Gemini guide service error.';
      console.error('Guide chat Gemini API error:', msg);
      res.status(502).json({
        error: `Could not get an AI guide reply right now (${msg}). You can still use the shortcut buttons above anytime.`,
      });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  // Express uncaught API error logger
  app.use((err: Error, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error('Unhandled server error:', err);
    recordCrashEntry({
      source: 'server',
      severity: 'crash',
      message: err?.message || 'Unhandled Express server error',
      stack: err?.stack,
      path: req.originalUrl,
    });
    if (!res.headersSent) {
      res.status(500).json({ error: 'Unexpected server error.' });
    }
  });

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`8420 Pages server running on http://0.0.0.0:${port}`);
  });
}

startServer();
