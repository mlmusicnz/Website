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

// TICKETS. One list of shows, three ticket types, and a shared cap per show (all types count towards it).
// To change a date or venue, change it here AND on that show's page.
const CAP = 100;
const TIERS = {
  unwaged: { name: 'Unwaged', price: 2000 },
  waged:   { name: 'Waged', price: 3000 },
  art:     { name: 'Art enthusiast (+ free mixtape)', price: 4000 },
};
const SHOWS = {
  '01': 'Wed 3 March · Whangārei · Woolshed',
  '02': 'Thu 4 March · Warkworth · The Church',
  '03': 'Fri 5 March · Whitianga · Monkey Playhouse',
  '04': 'Sat 6 March · Tauranga · Venue TBC',
  '05': 'Sun 7 March · Tāmaki Makaurau · House concert',
  '06': 'Sun 14 March · Te Whanganui-a-Tara · HBC MiniFest',
  '07': 'Wed 17 March · Te Awanga · Winery estate',
  '08': 'Thu 18 March · Palmerston North · Snails',
  '09': 'Fri 19 March · Whanganui · Porridge Watson',
  '10': 'Sat 20 March · Taranaki · Venue TBC',
  '11': 'Wed 24 March · Blenheim · Brayshaw Park Chapel',
  '12': 'Thu 25 March · Ōtautahi · Space Academy',
  '13': 'Fri 26 March · Hāwea · House concert',
  '14': 'Sat 27 March · Arrowtown · Big Beautiful Ball',
};

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/api/checkout' && request.method === 'POST') return checkout(request, env, url);
    if (url.pathname === '/api/tickets' && request.method === 'GET') return ticketsLeft(env, url);
    if (url.pathname === '/api/tickets' && request.method === 'POST') return ticketCheckout(request, env, url);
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

function stripe(env, path, body) {
  return fetch('https://api.stripe.com/v1/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { Authorization: `Bearer ${env.STRIPE_SECRET_KEY}`, 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
  }).then(r => r.json().then(d => ({ ok: r.ok, d })));
}

// How many tickets a show has sold: paid ones, plus ones someone is paying for right now (held for 30 min).
async function sold(env, show) {
  let n = 0, page = null;
  do {
    const q = new URLSearchParams({ query: `status:'succeeded' AND metadata['show']:'${show}'`, limit: '100', 'expand[]': 'data.latest_charge' });
    if (page) q.set('page', page);
    const { ok, d } = await stripe(env, 'payment_intents/search?' + q);
    if (!ok) throw new Error(JSON.stringify(d.error));
    for (const pi of d.data) if (!(pi.latest_charge && pi.latest_charge.refunded)) n += Number(pi.metadata.tickets) || 0;   // fully refunded tickets go back on sale
    page = d.has_more ? d.next_page : null;
  } while (page);
  let after = null;
  do {
    const q = new URLSearchParams({ status: 'open', limit: '100' });
    if (after) q.set('starting_after', after);
    const { ok, d } = await stripe(env, 'checkout/sessions?' + q);
    if (!ok) throw new Error(JSON.stringify(d.error));
    for (const s of d.data) if (s.metadata && s.metadata.show === show) n += Number(s.metadata.tickets) || 0;
    after = d.has_more ? d.data[d.data.length - 1].id : null;
  } while (after);
  return n;
}

async function ticketsLeft(env, url) {
  const show = url.searchParams.get('show');
  if (!SHOWS[show]) return json({ error: 'No such show' }, 404);
  if (!env.STRIPE_SECRET_KEY) return json({ left: CAP });
  try { return json({ left: Math.max(0, CAP - await sold(env, show)) }); }
  catch (e) { console.log('count error', e.message); return json({ left: null }); }
}

async function ticketCheckout(request, env, url) {
  if (!env.STRIPE_SECRET_KEY) return json({ error: 'Tickets not on sale yet' }, 500);
  let b;
  try { b = await request.json(); } catch { return json({ error: 'Bad order' }, 400); }
  const show = String(b.show), tier = TIERS[b.tier], qty = Math.floor(Number(b.qty));
  if (!SHOWS[show] || !tier || !(qty >= 1 && qty <= MAX_EACH)) return json({ error: 'Bad order' }, 400);
  let left;
  try { left = CAP - await sold(env, show); } catch (e) { console.log('count error', e.message); return json({ error: 'Tickets are having a moment, try again soon' }, 502); }
  if (left <= 0) return json({ error: 'Sold out, sorry', left: 0 }, 409);
  if (qty > left) return json({ error: `Only ${left} left`, left }, 409);

  const p = new URLSearchParams();
  const label = `Ticket · ${tier.name}`;
  p.append('line_items[0][quantity]', qty);
  p.append('line_items[0][price_data][currency]', 'nzd');
  p.append('line_items[0][price_data][unit_amount]', tier.price);
  p.append('line_items[0][price_data][product_data][name]', label);
  p.append('line_items[0][price_data][product_data][description]', SHOWS[show] + ' · doors 7pm, music 7.30pm');
  p.append('mode', 'payment');
  p.append('allowed_payment_method_types[0]', 'card');
  p.append('expires_at', Math.floor(Date.now() / 1000) + 30 * 60);   // unpaid holds let go after 30 min
  const meta = { show, tier: b.tier, tickets: qty, gig: SHOWS[show] };
  for (const [k, v] of Object.entries(meta)) { p.append(`metadata[${k}]`, v); p.append(`payment_intent_data[metadata][${k}]`, v); }
  p.append('payment_intent_data[description]', `${qty} × ${label} · ${SHOWS[show]}`);
  p.append('custom_fields[0][key]', 'newsletter');
  p.append('custom_fields[0][label][type]', 'custom');
  p.append('custom_fields[0][label][custom]', 'Join my newsletter?');
  p.append('custom_fields[0][type]', 'dropdown');
  p.append('custom_fields[0][optional]', 'true');
  p.append('custom_fields[0][dropdown][options][0][label]', 'Yes please');
  p.append('custom_fields[0][dropdown][options][0][value]', 'yes');
  p.append('custom_fields[0][dropdown][options][1][label]', 'No thanks');
  p.append('custom_fields[0][dropdown][options][1][value]', 'no');
  p.append('success_url', `${url.origin}/show-${show}.html?thanks=1`);
  p.append('cancel_url', `${url.origin}/show-${show}.html`);
  const { ok, d } = await stripe(env, 'checkout/sessions', p);
  if (!ok) { console.log('stripe error', JSON.stringify(d.error)); return json({ error: 'Tickets are having a moment, try again soon' }, 502); }
  return json({ url: d.url });
}

function json(o, status = 200) {
  return new Response(JSON.stringify(o), { status, headers: { 'Content-Type': 'application/json' } });
}
