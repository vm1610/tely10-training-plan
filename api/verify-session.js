// api/verify-session.js — confirms a Stripe Checkout session was actually paid.
// The Stripe Payment Link redirects to /?session_id={CHECKOUT_SESSION_ID};
// the client sends that id here instead of trusting a hardcoded URL token.

const SESSION_ID_RE = /^cs_(test|live)_[A-Za-z0-9]+$/

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method !== 'GET') {
    res.status(405).end()
    return
  }

  const sessionId = String(req.query.session_id || '')
  if (!SESSION_ID_RE.test(sessionId)) {
    res.status(400).json({ paid: false, error: 'Invalid session id' })
    return
  }

  const key = process.env.STRIPE_SECRET_KEY
  if (!key) {
    res.status(500).json({ paid: false, error: 'Payments not configured' })
    return
  }

  try {
    const stripeRes = await fetch(
      `https://api.stripe.com/v1/checkout/sessions/${encodeURIComponent(sessionId)}`,
      { headers: { Authorization: `Bearer ${key}` } },
    )
    if (!stripeRes.ok) {
      res.status(402).json({ paid: false })
      return
    }

    const session = await stripeRes.json()
    const expectedLink = process.env.STRIPE_PAYMENT_LINK_ID // optional: plink_...
    const linkMatches = !expectedLink || session.payment_link === expectedLink
    const paid = session.payment_status === 'paid' && linkMatches

    res.status(paid ? 200 : 402).json({ paid })
  } catch {
    res.status(502).json({ paid: false, error: 'Could not reach Stripe' })
  }
}
