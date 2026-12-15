// Finds the two plans in the Dodo Payments account and prints their payment links for web/.env.
// Changes nothing unless --create is given, which makes the missing ones.
//
//   node --env-file=.env web/scripts/checkout-setup.mjs [--create] [--brand brnd_...]
//
// DODO_BASE_URL and DODO_API_KEY come from that .env (.env.example). Start with the test key.

// Marks our products, in an account that may sell others.
const PLAN_KEY = "opendive_plan";

// In cents: the same prices as src/lib/pricing.ts.
const PLANS = {
  yearly: {
    name: "opendive: yearly",
    description: "The opendive installer and every new version, for as long as the plan renews.",
    price: {
      type: "recurring_price",
      currency: "USD",
      price: 1900,
      payment_frequency_count: 1,
      payment_frequency_interval: "Year",
      // How long it renews for in all, not the billing cycle.
      subscription_period_count: 20,
      subscription_period_interval: "Year",
      tax_inclusive: false,
    },
  },
  lifetime: {
    name: "opendive: lifetime",
    description: "The opendive installer and every new version, for one payment.",
    price: { type: "one_time_price", currency: "USD", price: 4900, tax_inclusive: false },
  },
};

const base = (process.env.DODO_BASE_URL ?? "").replace(/\/+$/, "");
const key = process.env.DODO_API_KEY ?? "";
if (!base || !key) {
  console.error("Set DODO_BASE_URL and DODO_API_KEY first.");
  process.exit(1);
}

const args = process.argv.slice(2);
const create = args.includes("--create");
const brand = args.includes("--brand") ? args[args.indexOf("--brand") + 1] : "";
const test = base.includes("//test.");
// Where a product is paid for: its payment link.
const checkout = (id) => `https://${test ? "test." : ""}checkout.dodopayments.com/buy/${id}`;

async function call(method, path, body) {
  const response = await fetch(`${base}${path}`, {
    method,
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: body ? JSON.stringify(body) : undefined,
  });
  const text = await response.text();
  if (!response.ok) throw new Error(`${method} ${path}: ${response.status} ${text.slice(0, 300)}`);
  return text ? JSON.parse(text) : null;
}

console.log(`Dodo account, ${test ? "test" : "LIVE"} mode.`);

const { items = [] } = await call("GET", "/products?page_size=100");
const existing = Object.fromEntries(items.filter((p) => p.metadata?.[PLAN_KEY]).map((p) => [p.metadata[PLAN_KEY], p]));

const lines = [];
for (const [plan, { name, description, price }] of Object.entries(PLANS)) {
  const label = `${name}, $${price.price / 100}`;
  let id = existing[plan]?.product_id;
  if (id) {
    console.log(`${label}: ${id}`);
    // Never changed from here: people may already be paying it.
    if (existing[plan].price !== price.price) console.warn(`  Its price at Dodo is ${existing[plan].price} cents.`);
  } else if (create) {
    const body = { name, description, tax_category: "digital_products", metadata: { [PLAN_KEY]: plan }, price };
    id = (await call("POST", "/products", brand ? { ...body, brand_id: brand } : body)).product_id;
    console.log(`${label}: made ${id}`);
  } else {
    console.log(`${label}: missing (--create makes it)`);
    continue;
  }
  lines.push(`CHECKOUT_URL_${plan.toUpperCase()}=${checkout(id)}`);
}

if (lines.length) console.log(`\nPut these in web/.env:\n${lines.join("\n")}`);
