interface Env {
  PAYSTACK_SECRET_KEY?: string;
  PAYFAST_MERCHANT_ID?: string;
  PAYFAST_MERCHANT_KEY?: string;
  YOCO_SECRET_KEY?: string;
  TWILIO_ACCOUNT_SID?: string;
  TWILIO_AUTH_TOKEN?: string;
  TWILIO_FROM_NUMBER?: string;
  CLICKATELL_API_KEY?: string;
}

export function onRequestGet(context: { env: Env }): Response {
  const { env } = context;
  const paystackConfigured = Boolean(env.PAYSTACK_SECRET_KEY?.trim());
  const payfastConfigured = Boolean(
    env.PAYFAST_MERCHANT_ID?.trim() && env.PAYFAST_MERCHANT_KEY?.trim()
  );
  const yocoConfigured = Boolean(env.YOCO_SECRET_KEY?.trim());
  const twilioConfigured = Boolean(
    env.TWILIO_ACCOUNT_SID?.trim() &&
      env.TWILIO_AUTH_TOKEN?.trim() &&
      env.TWILIO_FROM_NUMBER?.trim()
  );
  const clickatellConfigured = Boolean(env.CLICKATELL_API_KEY?.trim());

  const activeGateway = paystackConfigured
    ? 'paystack'
    : yocoConfigured
    ? 'yoco'
    : payfastConfigured
    ? 'payfast'
    : 'demo';

  const activeSmsProvider = twilioConfigured
    ? 'twilio'
    : clickatellConfigured
    ? 'clickatell'
    : 'demo';

  return new Response(
    JSON.stringify({
      payments: {
        paystackConfigured,
        payfastConfigured,
        yocoConfigured,
        activeGateway,
      },
      sms: {
        twilioConfigured,
        clickatellConfigured,
        activeSmsProvider,
      },
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json',
        'Cache-Control': 'no-store',
      },
    }
  );
}
