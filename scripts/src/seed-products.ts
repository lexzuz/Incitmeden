/**
 * Creates the incitmeden premium product and price in Stripe.
 * Run once: pnpm --filter @workspace/scripts exec tsx src/seed-products.ts
 *
 * Safe to run multiple times — checks for existing product before creating.
 */
import { getUncachableStripeClient } from './stripeClient.js';

async function seed() {
  const stripe = await getUncachableStripeClient();

  const existing = await stripe.products.search({
    query: "name:'incitmeden Premium' AND active:'true'",
  });

  if (existing.data.length > 0) {
    const prod = existing.data[0];
    console.log(`✓ Product already exists: ${prod.id}`);
    const prices = await stripe.prices.list({ product: prod.id, active: true });
    prices.data.forEach(p =>
      console.log(`  Price: ${p.id}  ${p.unit_amount! / 100} ${p.currency.toUpperCase()} (${p.type})`),
    );
    return;
  }

  const product = await stripe.products.create({
    name: 'incitmeden Premium',
    description: '2 years of premium access — ad-free, all features unlocked.',
  });
  console.log(`Created product: ${product.id}`);

  const price = await stripe.prices.create({
    product: product.id,
    unit_amount: 4900,   // 49,00 NOK — adjust as needed
    currency: 'nok',
    tax_behavior: 'inclusive',
  });
  console.log(`Created price: ${price.id}  49,00 NOK one-time`);

  console.log('\n✓ Done! Webhook will sync this to the database automatically.');
}

seed().catch((err) => { console.error(err); process.exit(1); });
