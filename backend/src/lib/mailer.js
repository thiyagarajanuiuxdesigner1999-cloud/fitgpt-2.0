// Sends transactional email through Resend (https://resend.com) when RESEND_API_KEY and MAIL_FROM are set.
// Without them, email is not sent: in development the message is printed to the server log instead,
// so password reset can still be tested locally. Nothing here pretends an email went out.

const configured = () => Boolean(process.env.RESEND_API_KEY && process.env.MAIL_FROM);

async function sendEmail({ to, subject, text, html }) {
  if (!configured()) {
    if (process.env.NODE_ENV !== 'production') console.log(`[mail not configured] To: ${to}\nSubject: ${subject}\n${text}`);
    return { sent: false, reason: 'not_configured' };
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from: process.env.MAIL_FROM, to: [to], subject, text, html }),
  });
  if (!res.ok) {
    console.error('Email send failed', res.status, (await res.text()).slice(0, 300));
    return { sent: false, reason: 'provider_error' };
  }
  return { sent: true };
}

module.exports = { sendEmail, mailConfigured: configured };
