import 'dotenv/config';
import express from 'express';
import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';
import { INITIAL_MARKETPLACE_STATE } from './src/data/seedData.ts';
import {
  getProviderRatingStats,
  isProviderLive,
} from './src/utils/profileCompleteness.ts';
import type {
  IntegrationStatus,
  MarketplaceState,
  ProviderProfile,
  Review,
  SearchMatchResult,
} from './src/types.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.join(__dirname, '.data');
const DATA_FILE = path.join(DATA_DIR, 'marketplace-state.json');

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
  gateway: 'payfast' | 'yoco' | 'demo';
  amountZar: number;
  status: 'pending' | 'paid';
  createdAt: number;
}

const otpStore = new Map<string, OtpRecord>();
const otpRateLimits = new Map<string, { count: number; windowStart: number }>();
const checkoutStore = new Map<string, CheckoutRecord>();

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

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in Secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getIntegrationStatus(): IntegrationStatus {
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
      payfastConfigured,
      yocoConfigured,
      activeGateway: yocoConfigured ? 'yoco' : payfastConfigured ? 'payfast' : 'demo',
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

  // Integration status (safe boolean flags only)
  app.get('/api/integrations/status', (_req, res) => {
    res.json(getIntegrationStatus());
  });

  // Fallback initial state endpoint
  app.get('/api/state', (_req, res) => {
    res.json(fallbackState);
  });

  // AI-powered local service search using Gemini API
  app.post('/api/search', async (req, res) => {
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

    const liveProviders = inputProviders.filter((p) => isProviderLive(p));
    if (liveProviders.length === 0) {
      res.json({
        query,
        matches: [],
        noGoodMatch: true,
        helpfulMessage:
          'There are no active, approved providers listed yet. Post a request below so new local businesses can see it.',
        suggestedCategory: inputCategories[0] || 'General',
        usedAi: false,
      });
      return;
    }

    const catalogForAi = liveProviders.map((p) => ({
      id: p.id,
      businessName: p.businessName,
      category: p.category,
      description: p.description,
      services: p.services.map((s) => `${s.name} (${s.priceRange})`),
      workingHours: p.workingHours,
      serviceArea: p.serviceArea,
      yearsExperience: p.yearsExperience,
      qualifications: p.qualifications,
    }));

    try {
      const ai = getGeminiClient();
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: `Customer search in Postmasburg (8420), South Africa: "${query}"

Available verified, active local providers:
${JSON.stringify(catalogForAi, null, 2)}

Available categories: ${inputCategories.join(', ')}`,
        config: {
          systemInstruction: `You are the smart search assistant for 8420 Pages, a local service directory in Postmasburg, South Africa.
Understand natural everyday wording, South African slang, and vague descriptions:
- "geyser" = hot water cylinder/plumber; "bakkie" = pickup truck/mechanic; "DB board" / "trip switch" / "loadshedding" / "inverter" = electrician; "SARS" / "eFiling" / "books" = accounting & tax; "koeksisters" / "melktert" / "birthday cake" / "braai platter" = baking & catering; "extra classes" / "matric" = tutoring; "braids" / "gelish" / "matric hair" = beauty & hair; "red dust" / "couch clean" = cleaning; "thorn tree" / "sprinkler" / "lawn" = gardening.
- Also notice schedule/location constraints like "works weekends", "Saturday", "Boichoko", "Postdene", "roadside".

Task:
1. Return matching providers from the provided list ONLY. Never invent provider IDs.
2. Assign each matched provider a relevanceTier:
   - 3 = Direct, strong match for the exact request (including any weekend/location constraint)
   - 2 = Good match for the job, though maybe slightly broader or partial fit
   - 1 = Useful related option
3. Write a friendly, plain-English 1-line "reason" (max 14 words) explaining why this specific provider matched the customer's words.
4. If NO provider genuinely fits the request, set noGoodMatch: true, matches: [], and write a kind 1–2 sentence helpfulMessage in plain language inviting them to post a town request.
5. Set suggestedCategory to the closest category from the available categories list.`,
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              matches: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    providerId: { type: Type.STRING },
                    relevanceTier: { type: Type.INTEGER },
                    reason: { type: Type.STRING },
                  },
                  required: ['providerId', 'relevanceTier', 'reason'],
                },
              },
              noGoodMatch: { type: Type.BOOLEAN },
              helpfulMessage: { type: Type.STRING },
              suggestedCategory: { type: Type.STRING },
            },
            required: ['matches', 'noGoodMatch', 'helpfulMessage', 'suggestedCategory'],
          },
        },
      });

      const rawText = (response.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as {
        matches: Array<{ providerId: string; relevanceTier: number; reason: string }>;
        noGoodMatch: boolean;
        helpfulMessage: string;
        suggestedCategory: string;
      };

      const liveMap = new Map(liveProviders.map((p) => [p.id, p]));
      const seenIds = new Set<string>();
      const enrichedMatches: SearchMatchResult[] = [];

      for (const m of parsed.matches || []) {
        const provider = liveMap.get(m.providerId);
        if (!provider || seenIds.has(provider.id)) continue;
        seenIds.add(provider.id);
        const { avgRating, reviewCount } = getProviderRatingStats(provider.id, inputReviews);
        enrichedMatches.push({
          provider,
          relevanceTier: Math.max(1, Math.min(3, Number(m.relevanceTier) || 2)),
          reason: m.reason || `Matches your search for "${query}"`,
          avgRating,
          reviewCount,
        });
      }

      enrichedMatches.sort((a, b) => {
        if (b.relevanceTier !== a.relevanceTier) {
          return b.relevanceTier - a.relevanceTier;
        }
        if (b.avgRating !== a.avgRating) {
          return b.avgRating - a.avgRating;
        }
        return b.reviewCount - a.reviewCount;
      });

      res.json({
        query,
        matches: enrichedMatches,
        noGoodMatch: Boolean(parsed.noGoodMatch) || enrichedMatches.length === 0,
        helpfulMessage:
          parsed.helpfulMessage ||
          (enrichedMatches.length === 0
            ? `We could not find a listed business in Postmasburg for "${query}" yet.`
            : ''),
        suggestedCategory: parsed.suggestedCategory || inputCategories[0] || 'Plumbing',
        usedAi: true,
      });
    } catch (err) {
      const message = err instanceof Error ? err.message : 'Smart search request failed.';
      console.error('Gemini search error:', message);
      res.status(502).json({
        error: `Smart search could not connect to Gemini right now (${message}). Check Settings > Secrets for GEMINI_API_KEY, or browse categories below.`,
      });
    }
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
    const rawPhone = typeof req.body?.phone === 'string' ? req.body.phone.trim() : '';
    const message = typeof req.body?.message === 'string' ? req.body.message.trim().slice(0, 160) : '';
    if (!rawPhone || !message) {
      res.status(400).json({ error: 'Phone and message are required.' });
      return;
    }
    const phone = normalizeZaPhone(rawPhone);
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
  app.post('/api/payments/create-checkout', async (req, res) => {
    const providerId = typeof req.body?.providerId === 'string' ? req.body.providerId.trim() : '';
    const businessName =
      typeof req.body?.businessName === 'string' ? req.body.businessName.trim().slice(0, 80) : '8420 Business';
    const email = typeof req.body?.email === 'string' ? req.body.email.trim() : '';
    const amountZar = Math.max(1, Math.min(10000, Math.round(Number(req.body?.amountZar) || 149)));
    const requestedGateway = req.body?.gateway as 'payfast' | 'yoco' | 'auto' | undefined;

    if (!providerId) {
      res.status(400).json({ error: 'Provider ID is required to start checkout.' });
      return;
    }

    const status = getIntegrationStatus().payments;
    const origin = getAppOrigin(req);
    const checkoutId = `chk_${crypto.randomBytes(10).toString('hex')}`;

    const useYoco =
      (requestedGateway === 'yoco' || (requestedGateway !== 'payfast' && status.activeGateway === 'yoco')) &&
      status.yocoConfigured;
    const usePayFast =
      !useYoco &&
      (requestedGateway === 'payfast' || requestedGateway !== 'yoco') &&
      status.payfastConfigured;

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
            metadata: { providerId, checkoutId, businessName },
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
          status: 'pending',
          createdAt: Date.now(),
        });
        res.json({
          mode: 'yoco_redirect',
          checkoutId,
          yocoCheckoutId: data.id,
          checkoutUrl: data.redirectUrl,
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

      const formFields: Record<string, string> = {
        merchant_id: process.env.PAYFAST_MERCHANT_ID!.trim(),
        merchant_key: process.env.PAYFAST_MERCHANT_KEY!.trim(),
        return_url: `${origin}/?payment=success&gateway=payfast&providerId=${encodeURIComponent(providerId)}&checkoutId=${checkoutId}`,
        cancel_url: `${origin}/?payment=cancelled&providerId=${encodeURIComponent(providerId)}`,
        notify_url: `${origin}/api/payments/payfast-itn`,
        email_address: email || 'mypostcodepages@gmail.com',
        m_payment_id: checkoutId,
        amount: amountZar.toFixed(2),
        item_name: `8420 Pages Listing - ${businessName}`.slice(0, 95),
        subscription_type: '1',
        recurring_amount: amountZar.toFixed(2),
        frequency: '3',
        cycles: '0',
      };
      formFields.signature = buildPayFastSignature(formFields, process.env.PAYFAST_PASSPHRASE);

      checkoutStore.set(checkoutId, {
        id: checkoutId,
        providerId,
        gateway: 'payfast',
        amountZar,
        status: 'pending',
        createdAt: Date.now(),
      });

      res.json({
        mode: 'payfast_form',
        checkoutId,
        actionUrl,
        formFields,
      });
      return;
    }

    // Sandbox Demo checkout when PayFast/Yoco keys aren't connected yet
    checkoutStore.set(checkoutId, {
      id: checkoutId,
      providerId,
      gateway: 'demo',
      amountZar,
      status: 'pending',
      createdAt: Date.now(),
    });
    res.json({
      mode: 'sandbox_demo',
      checkoutId,
      amountZar,
      message: 'PayFast / Yoco keys are not configured yet — running sandbox demo payment.',
    });
  });

  // Verify checkout completion (live Yoco API check, PayFast ITN status, or sandbox confirmation)
  app.post('/api/payments/verify-checkout', async (req, res) => {
    const checkoutId = typeof req.body?.checkoutId === 'string' ? req.body.checkoutId.trim() : '';
    const record = checkoutStore.get(checkoutId);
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
      });
      return;
    }

    if (record.gateway === 'payfast') {
      res.json({
        verified: record.status === 'paid',
        providerId: record.providerId,
        gateway: 'payfast',
      });
      return;
    }

    // Sandbox demo verification
    record.status = 'paid';
    res.json({
      verified: true,
      providerId: record.providerId,
      gateway: 'demo',
    });
  });

  // PayFast ITN webhook with MD5 signature check
  app.post('/api/payments/payfast-itn', (req, res) => {
    const payload = req.body as Record<string, string>;
    const receivedSig = payload?.signature || '';
    const withoutSig: Record<string, string> = {};
    for (const [k, v] of Object.entries(payload || {})) {
      if (k !== 'signature') withoutSig[k] = String(v);
    }
    const expectedSig = buildPayFastSignature(withoutSig, process.env.PAYFAST_PASSPHRASE);
    if (!receivedSig || receivedSig !== expectedSig) {
      res.status(400).send('Invalid signature');
      return;
    }
    const checkoutId = payload.m_payment_id;
    const record = checkoutStore.get(checkoutId);
    if (record && payload.payment_status === 'COMPLETE') {
      record.status = 'paid';
    }
    res.status(200).send('OK');
  });

  // Yoco webhook with HMAC-SHA256 verification
  app.post('/api/payments/yoco-webhook', (req, res) => {
    const secret = process.env.YOCO_WEBHOOK_SECRET?.trim();
    if (!secret) {
      res.status(503).send('Webhook secret not configured');
      return;
    }
    const sigHeader = req.get('webhook-signature') || '';
    const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody;
    if (!rawBody || !sigHeader) {
      res.status(400).send('Missing signature');
      return;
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
    const event = req.body as { type?: string; payload?: { metadata?: { checkoutId?: string } } };
    const checkoutId = event?.payload?.metadata?.checkoutId;
    if (event?.type === 'payment.succeeded' && checkoutId) {
      const record = checkoutStore.get(checkoutId);
      if (record) record.status = 'paid';
    }
    res.status(200).send('OK');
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

  const port = Number(process.env.PORT) || 3000;
  app.listen(port, '0.0.0.0', () => {
    console.log(`8420 Pages server running on http://0.0.0.0:${port}`);
  });
}

startServer();
