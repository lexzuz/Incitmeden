import { Router, type IRouter } from "express";
import { db } from "@workspace/db";
import { premiumDevices } from "@workspace/db/schema";
import { eq } from "drizzle-orm";
import { getUncachableStripeClient } from "../stripeClient.js";

const router: IRouter = Router();

const TWO_YEARS_MS = 2 * 365 * 24 * 60 * 60 * 1000;

// ---------------------------------------------------------------------------
// GET /api/premium/status?deviceId=xxx
// Returns whether this device has active premium.
// This is the single authoritative source of truth — localStorage is only a
// local cache; the DB is what counts.
// ---------------------------------------------------------------------------
router.get("/premium/status", async (req, res) => {
  const deviceId = req.query["deviceId"] as string | undefined;
  if (!deviceId) return res.status(400).json({ error: "deviceId required" });

  try {
    const [row] = await db
      .select()
      .from(premiumDevices)
      .where(eq(premiumDevices.deviceId, deviceId));

    if (!row) return res.json({ isPremium: false, expiresAt: null });

    const isPremium = row.expiresAt.getTime() > Date.now();
    return res.json({
      isPremium,
      expiresAt: row.expiresAt.toISOString(),
    });
  } catch (err) {
    console.error("premium/status error", err);
    return res.status(500).json({ error: "internal error" });
  }
});

// ---------------------------------------------------------------------------
// POST /api/checkout
// Body: { deviceId: string }
// Creates a Stripe Checkout session for a one-time premium purchase.
// client_reference_id = deviceId so the webhook can link payment → device.
// ---------------------------------------------------------------------------
router.post("/checkout", async (req, res) => {
  const { deviceId } = req.body as { deviceId?: string };
  if (!deviceId) return res.status(400).json({ error: "deviceId required" });

  try {
    const stripe = await getUncachableStripeClient();

    // Find the single active one-time price for the incitmeden premium product
    const prices = await stripe.prices.list({ active: true, type: "one_time", limit: 10 });
    const price = prices.data[0];
    if (!price) {
      return res.status(503).json({ error: "No product configured yet — run seed-products first" });
    }

    const origin = `${req.protocol}://${req.get("host")}`;

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      payment_method_types: ["card"],
      line_items: [{ price: price.id, quantity: 1 }],
      client_reference_id: deviceId,
      success_url: `${origin}/?payment=verified&session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${origin}/`,
    });

    return res.json({ url: session.url });
  } catch (err) {
    console.error("checkout error", err);
    return res.status(500).json({ error: "internal error" });
  }
});

// ---------------------------------------------------------------------------
// POST /api/premium/restore
// Body: { sessionId: string }
// Let a user on a NEW device restore premium by providing their Stripe
// session ID (shown in their Stripe receipt email).
// ---------------------------------------------------------------------------
router.post("/premium/restore", async (req, res) => {
  const { sessionId } = req.body as { sessionId?: string };
  if (!sessionId) return res.status(400).json({ error: "sessionId required" });

  // Look for a matching row — if found the payment was real
  try {
    const [existing] = await db
      .select()
      .from(premiumDevices)
      .where(eq(premiumDevices.stripeSessionId, sessionId));

    if (!existing) return res.status(404).json({ error: "Session not found" });
    if (existing.expiresAt.getTime() <= Date.now()) {
      return res.status(410).json({ error: "Premium has expired" });
    }

    return res.json({ isPremium: true, expiresAt: existing.expiresAt.toISOString() });
  } catch (err) {
    console.error("restore error", err);
    return res.status(500).json({ error: "internal error" });
  }
});

export default router;
