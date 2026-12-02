// THE STRIPE HELPER.
// The website is just files. This small bit of code runs on Cloudflare when someone presses Checkout:
// it builds the Stripe checkout with what's in their order, using prices from the list below
// (so nobody can change a price in their browser), then sends them to Stripe to pay.
// The Stripe secret key lives in Cloudflare (Settings → Variables and Secrets → STRIPE_SECRET_KEY), never in this file.

const MERCH = {
  'omd-vinyl': { name: "Oh My Darling, vinyl LP", price: 5000, image: 'images/merch/omd-vinyl.jpg' },
  'ig-tee':    { name: "I'm Gorgeous, T-shirt",   price: 4000, image: 'images/merch/tee-im-gorgeous.jpg', sizes: ['S', 'M', 'L', 'XL'] },
};
const SHIPPING = [
  { name: 'NZ Post (tracked)', amount: 800 },        // placeholder price, Michael to confirm
  { name: 'Pick up at a show (free)', amount: 0 },
];
const MAX_EACH = 10;

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/checkout' && request.method === 'POST') return checkout(request, env, url);
    if (url.pathname.startsWith('/api/')) return json({ error: 'Not found' }, 404);
    return env.ASSETS.fetch(request);
  },
};

async function checkout(request, env, url) {
  if (!env.STRIPE_SECRET_KEY) return json({ error: 'Shop not set up yet' }, 500);
  let body;
  try { body = await request.json(); } catch { return json({ error: 'Bad order' }, 400); }
  const items = Array.isArray(body.items) ? body.items : [];
  const p = new URLSearchParams();
  let n = 0;
  for (const it of items) {
    const m = MERCH[it.id];
    const qty = Math.floor(Number(it.qty));
    if (!m || !(qty >= 1 && qty <= MAX_EACH)) return json({ error: 'Bad order' }, 400);
    if (m.sizes && !m.sizes.includes(it.size)) return json({ error: 'Pick a size' }, 400);
    const label = m.sizes ? `${m.name} (size ${it.size})` : m.name;
    p.append(`line_items[${n}][quantity]`, qty);
    p.append(`line_items[${n}][price_data][currency]`, 'nzd');
    p.append(`line_items[${n}][price_data][unit_amount]`, m.price);
    p.append(`line_items[${n}][price_data][product_data][name]`, label);
    p.append(`line_items[${n}][price_data][product_data][images][0]`, `${url.origin}/${m.image}`);
    if (m.sizes) p.append(`line_items[${n}][price_data][product_data][metadata][size]`, it.size);
    n++;
  }
  if (!n || n > 20) return json({ error: 'Your order is empty' }, 400);
  p.append('mode', 'payment');
  p.append('allowed_payment_method_types[0]', 'card');          // card + Apple Pay + Google Pay. No Klarna.
  p.append('shipping_address_collection[allowed_countries][0]', 'NZ');
  SHIPPING.forEach((s, i) => {
    p.append(`shipping_options[${i}][shipping_rate_data][type]`, 'fixed_amount');
    p.append(`shipping_options[${i}][shipping_rate_data][display_name]`, s.name);
    p.append(`shipping_options[${i}][shipping_rate_data][fixed_amount][amount]`, s.amount);
    p.append(`shipping_options[${i}][shipping_rate_data][fixed_amount][currency]`, 'nzd');
  });
  // Optional newsletter question (Stripe's tick box isn't offered in NZ)
  p.append('custom_fields[0][key]', 'newsletter');
  p.append('custom_fields[0][label][type]', 'custom');
  p.append('custom_fields[0][label][custom]', 'Join my newsletter?');
  p.append('custom_fields[0][type]', 'dropdown');
  p.append('custom_fields[0][optional]', 'true');
  p.append('custom_fields[0][dropdown][options][0][label]', 'Yes please');
  p.append('custom_fields[0][dropdown][options][0][value]', 'yes');
  p.append('custom_fields[0][dropdown][options][1][label]', 'No thanks');
  p.append('custom_fields[0][dropdown][options][1][value]', 'no');
  p.append('success_url', `${url.origin}/merch.html?thanks=1`);
  p.append('cancel_url', `${url.origin}/merch.html`);

  const r = await fetch('https://api.stripe.com/v1/checkout/sessions', {
    method: 'POST',
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body: p,
  });
  const s = await r.json();
  if (!r.ok) { console.log('stripe error', JSON.stringify(s.error)); return json({ error: 'Checkout is having a moment, try again soon' }, 502); }
  return json({ url: s.url });
}

function json(o, status = 200) {
  return new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
}
