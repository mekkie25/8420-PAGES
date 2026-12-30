interface Env {
  PAYSTACK_SECRET_KEY?: string;
  DISABLE_DEMO_PAYMENTS?: string;
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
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

  const checkoutId = typeof body.checkoutId === 'string' ? body.checkoutId.trim() : '';
  if (!checkoutId || !/^[a-zA-Z0-9_-]{4,128}$/.test(checkoutId)) {
    return jsonResponse({ error: 'Valid checkout reference is required.' }, 400);
  }

  const secretKey = env.PAYSTACK_SECRET_KEY?.trim();
  if (!secretKey) {
    if (env.DISABLE_DEMO_PAYMENTS === 'true') {
      return jsonResponse(
        { verified: false, error: 'Live payment verification is not configured.' },
        503
      );
    }
    return jsonResponse({
      verified: true,
      gateway: 'demo',
    });
  }

  try {
    const psResp = await fetch(
      `https://api.paystack.co/transaction/verify/${encodeURIComponent(checkoutId)}`,
      {
        headers: {
          Authorization: `Bearer ${secretKey}`,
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
          planType?: 'one_off' | 'multi_month' | 'monthly_recurring';
          months?: number;
          amountZar?: number;
          billingDayOfMonth?: number;
        };
      };
    };

    const tx = psJson.data;
    const paidZar = typeof tx?.amount === 'number' ? Math.round(tx.amount / 100) : 0;
    const expectedAmount = Number(tx?.metadata?.amountZar) || 0;
    const amountOk = !expectedAmount || Math.abs(paidZar - expectedAmount) <= 1;

    const verified =
      psResp.ok &&
      psJson.status === true &&
      tx?.status === 'success' &&
      tx?.currency === 'ZAR' &&
      paidZar >= 1 &&
      amountOk;

    const planType = tx?.metadata?.planType;
    const billingPlan =
      planType === 'one_off' || planType === 'multi_month' || planType === 'monthly_recurring'
        ? {
            planType,
            months:
              planType === 'multi_month'
                ? Math.max(2, Math.min(24, Math.round(Number(tx?.metadata?.months) || 3)))
                : planType === 'monthly_recurring'
                ? Math.max(1, Math.min(24, Math.round(Number(tx?.metadata?.months) || 1)))
                : 1,
            totalAmountZar: paidZar,
            ...(planType === 'monthly_recurring' && tx?.metadata?.billingDayOfMonth
              ? {
                  billingDayOfMonth: Math.max(
                    1,
                    Math.min(28, Math.round(Number(tx.metadata.billingDayOfMonth) || 1))
                  ),
                }
              : {}),
          }
        : undefined;

    return jsonResponse({
      verified,
      providerId: tx?.metadata?.providerId || '',
      gateway: 'paystack',
      amountZar: paidZar,
      ...(billingPlan ? { billingPlan } : {}),
    });
  } catch {
    return jsonResponse(
      {
        verified: false,
        gateway: 'paystack',
        error: 'Could not reach Paystack to verify this transaction.',
      },
      502
    );
  }
}
