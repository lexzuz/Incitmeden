import { db } from "@workspace/db";
import { premiumDevices } from "@workspace/db/schema";
import { getStripeSync, getUncachableStripeClient } from './stripeClient.js';

const TWO_YEARS_MS = 2 * 365 * 24 * 60 * 60 * 1000;

export class WebhookHandlers {
  static async processWebhook(payload: Buffer, signature: string): Promise<void> {
    if (!Buffer.isBuffer(payload)) {
      throw new Error(
        'STRIPE WEBHOOK ERROR: Payload must be a Buffer. ' +
        'FIX: Ensure webhook route is registered BEFORE app.use(express.json()).'
      );
    }

    // 1. stripe-replit-sync: verifies signature + syncs to stripe.* schema tables
    const sync = await getStripeSync();
    await sync.processWebhook(payload, signature);

    // 2. Custom: parse event (signature already verified above) and update
    //    our own premium_devices table when a checkout is paid.
    try {
      const event = JSON.parse(payload.toString()) as { type: string; data: { object: any } };
      if (event.type === 'checkout.session.completed') {
        const session = event.data.object;
        const deviceId: string | null = session.client_reference_id ?? null;
        if (deviceId && session.payment_status === 'paid') {
          const expiresAt = new Date(Date.now() + TWO_YEARS_MS);
          await db
            .insert(premiumDevices)
            .values({ deviceId, stripeSessionId: session.id, expiresAt })
            .onConflictDoUpdate({
              target: premiumDevices.deviceId,
              set: { expiresAt, stripeSessionId: session.id },
            });
          console.log(`Premium activated for device ${deviceId} → expires ${expiresAt.toISOString()}`);
        }
      }
    } catch (err) {
      // Never let custom logic fail the webhook response — Stripe would retry forever
      console.error('Custom webhook handler error (non-fatal):', err);
    }
  }
}
