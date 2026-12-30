interface Env {
  APP_URL?: string;
  PAYSTACK_SECRET_KEY?: string;
  PAYSTACK_MONTHLY_PLAN_CODE?: string;
  SUBSCRIPTION_MONTHLY_PRICE_ZAR?: string;
}

type PlanType = 'one_off' | 'multi_month' | 'monthly_recurring';

interface NormalizedPlan {
  planType: PlanType;
  months: number;
  totalAmountZar: number;
  billingDayOfMonth?: number;
  acceptedTermsAt?: string;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
}

function randomHex(byteLen = 10): string {
  const bytes = new Uint8Array(byteLen);
  crypto.getRandomValues(bytes);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function normalizeBillingPlan(raw: unknown, amountZar: number): NormalizedPlan {
  const obj = (raw && typeof raw === 'object' ? raw : {}) as Partial<NormalizedPlan>;
  const planType: PlanType =
    obj.planType === 'monthly_recurring' || obj.planType === 'multi_month'
      ? obj.planType
      : 'one_off';
  const months =
    planType === 'multi_month'
      ? Math.max(2, Math.min(24, Math.round(Number(obj.months) || 3)))
      : 1;
  const plan: NormalizedPlan = {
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

function resolveOrigin(request: Request, env: Env): string {
  const configured = env.APP_URL?.trim();
  if (configured && /^https?:\/\//.test(configured)) {
    return configured.replace(/\/$/, '');
  }
  try {
    return new URL(request.url).origin;
  } catch {
    return 'https://8420.pages.dev';
  }
}

export async function onRequestPost(context: {
  request: Request;
  env: Env;
}): Promise<Response> {
  const { request, env } = context;

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.' }, 400);
  }

  const providerId = typeof body.providerId === 'string' ? body.providerId.trim() : '';
  const businessName =
    typeof body.businessName === 'string'
      ? body.businessName.trim().slice(0, 80)
      : '8420 Business';
  const emailRaw = typeof body.email === 'string' ? body.email.trim().slice(0, 160) : '';
  const rawAmount = Number(body.amountZar);

  if (!providerId || !/^[a-zA-Z0-9_-]{1,128}$/.test(providerId)) {
    return jsonResponse({ error: 'Provider ID is required to start checkout.' }, 400);
  }
  if (!Number.isFinite(rawAmount) || rawAmount < 10 || rawAmount > 100000) {
    return jsonResponse({ error: 'Invalid checkout amount.' }, 400);
  }

  const amountZar = Math.round(rawAmount);
  const billingPlan = normalizeBillingPlan(body.billingPlan, amountZar);

  const envMinMonthly = Number(env.SUBSCRIPTION_MONTHLY_PRICE_ZAR);
  if (Number.isFinite(envMinMonthly) && envMinMonthly >= 10) {
    const expectedMinimum = Math.round(envMinMonthly) * billingPlan.months;
    if (amountZar < expectedMinimum) {
      return jsonResponse({ error: 'Checkout amount does not match the selected plan price.' }, 400);
    }
  }

  const checkoutId = `chk_${randomHex(10)}`;
  const secretKey = env.PAYSTACK_SECRET_KEY?.trim();

  if (!secretKey) {
    return jsonResponse({
      mode: 'sandbox_demo',
      checkoutId,
      amountZar,
      billingPlan,
      message: 'PAYSTACK_SECRET_KEY is not configured yet — running sandbox demo payment.',
    });
  }

  const origin = resolveOrigin(request, env);
  const customerEmail = emailRaw.includes('@') ? emailRaw : 'mypostcodepages@gmail.com';
  const planCode =
    billingPlan.planType === 'monthly_recurring'
      ? env.PAYSTACK_MONTHLY_PLAN_CODE?.trim()
      : '';

  const initPayload: Record<string, unknown> = {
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
    initPayload.plan = planCode;
  }

  try {
    const psResp = await fetch('https://api.paystack.co/transaction/initialize', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(initPayload),
    });
    const psData = (await psResp.json()) as {
      status?: boolean;
      message?: string;
      data?: { authorization_url?: string; reference?: string };
    };
    if (!psResp.ok || !psData.status || !psData.data?.authorization_url) {
      return jsonResponse(
        { error: psData.message || 'Paystack checkout initialization failed.' },
        502
      );
    }

    return jsonResponse({
      mode: 'paystack_redirect',
      checkoutId: psData.data.reference || checkoutId,
      checkoutUrl: psData.data.authorization_url,
      amountZar,
      billingPlan,
    });
  } catch (err) {
    return jsonResponse(
      { error: err instanceof Error ? err.message : 'Paystack checkout request failed.' },
      502
    );
  }
}
