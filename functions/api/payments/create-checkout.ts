interface Env {
  APP_URL?: string;
  PAYSTACK_SECRET_KEY?: string;
  PAYSTACK_MONTHLY_PLAN_CODE?: string;
  SUBSCRIPTION_MONTHLY_PRICE_ZAR?: string;
}

type PlanType = 'one_off' | 'multi_month' | 'monthly_recurring';

interface NormalizedPlan {
  planType: PlanType;
  /**
   * - one_off: always 1
   * - multi_month: 2..24 (paid upfront in a single transaction)
   * - monthly_recurring: 1 = ongoing until cancelled; 2..24 = auto-renew for N monthly charges (Paystack invoice_limit)
   */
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

  let months = 1;
  if (planType === 'multi_month') {
    months = Math.max(2, Math.min(24, Math.round(Number(obj.months) || 3)));
  } else if (planType === 'monthly_recurring') {
    const rawMonths = Math.round(Number(obj.months) || 1);
    months = rawMonths >= 2 ? Math.min(24, rawMonths) : 1;
  }

  const plan: NormalizedPlan = {
    planType,
    months,
    totalAmountZar: amountZar,
  };
  if (planType === 'monthly_recurring') {
    const todayDay = Math.min(28, Math.max(1, new Date().getUTCDate()));
    plan.billingDayOfMonth = todayDay;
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

async function resolveOrCreateMonthlyPlanCode(
  secretKey: string,
  configuredPlanCode: string | undefined,
  amountZar: number
): Promise<string> {
  const trimmed = configuredPlanCode?.trim();
  if (trimmed) return trimmed;

  const amountSubunit = amountZar * 100;

  // Reuse an existing monthly ZAR plan for this exact price so Paystack stays tidy.
  const listResp = await fetch('https://api.paystack.co/plan?perPage=50', {
    headers: { Authorization: `Bearer ${secretKey}` },
  });
  if (listResp.ok) {
    const listJson = (await listResp.json()) as {
      status?: boolean;
      data?: Array<{
        plan_code?: string;
        amount?: number;
        interval?: string;
        currency?: string;
        name?: string;
        invoice_limit?: number | null;
      }>;
    };
    const match = (listJson.data || []).find(
      (p) =>
        Boolean(p.plan_code) &&
        p.interval === 'monthly' &&
        p.currency === 'ZAR' &&
        p.amount === amountSubunit &&
        !p.invoice_limit &&
        String(p.name || '').startsWith('8420 PAGES Monthly')
    );
    if (match?.plan_code) {
      return match.plan_code;
    }
  }

  const createResp = await fetch('https://api.paystack.co/plan', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${secretKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      name: `8420 PAGES Monthly (R${amountZar})`,
      interval: 'monthly',
      amount: amountSubunit,
      currency: 'ZAR',
    }),
  });
  const createJson = (await createResp.json()) as {
    status?: boolean;
    message?: string;
    data?: { plan_code?: string };
  };
  if (!createResp.ok || !createJson.status || !createJson.data?.plan_code) {
    throw new Error(createJson.message || 'Could not create recurring Paystack monthly plan.');
  }
  return createJson.data.plan_code;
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
    const chargedMonths = billingPlan.planType === 'multi_month' ? billingPlan.months : 1;
    const expectedMinimum = Math.round(envMinMonthly) * chargedMonths;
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

  try {
    if (billingPlan.planType === 'monthly_recurring') {
      const planCode = await resolveOrCreateMonthlyPlanCode(
        secretKey,
        env.PAYSTACK_MONTHLY_PLAN_CODE,
        amountZar
      );
      initPayload.plan = planCode;
      // Optional fixed auto-renewal term (e.g., 3, 6, 12 months). Omit for ongoing until cancelled.
      if (billingPlan.months >= 2) {
        initPayload.invoice_limit = billingPlan.months;
      }
    }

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
