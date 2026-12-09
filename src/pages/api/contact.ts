import type { APIRoute } from 'astro';
import { EMAIL_PASS, EMAIL_USER } from 'astro:env/server';
import nodemailer from 'nodemailer';
import { getLocale, useTranslations } from '../../i18n';
import { company } from '../../lib/content';

export const prerender = false;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const HONEYPOT_FIELD = 'sitio-web';

function readField(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === 'string' ? value.trim() : '';
}

function oneLine(value: string) {
  return value.replace(/[\r\n\u0000]+/g, ' ').trim();
}

function escapeHtml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function safeReturnUrl(request: Request, locale: string) {
  const anchor = useTranslations(locale).anchors.contact;
  const fallback = new URL(locale === 'en' ? '/en/' : '/', request.url);
  fallback.hash = anchor;

  const referer = request.headers.get('referer');
  if (!referer) return fallback.toString();

  try {
    const candidate = new URL(referer);
    if (candidate.origin !== new URL(request.url).origin) return fallback.toString();
    candidate.hash = anchor;
    return candidate.toString();
  } catch {
    return fallback.toString();
  }
}

function respond(request: Request, message: string, status: number, locale: string) {
  if (request.headers.get('accept')?.includes('application/json')) {
    return Response.json({ message }, { status, headers: { 'cache-control': 'no-store' } });
  }

  const back = safeReturnUrl(request, locale);
  const html = `<!doctype html>
<html lang="${locale === 'en' ? 'en' : 'es'}">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(message)}</title>
<body style="font-family: sans-serif; max-width: 36rem; margin: 4rem auto; padding: 0 1.5rem; line-height: 1.5;">
<p>${escapeHtml(message)}</p>
<p><a href="${escapeHtml(back)}">${escapeHtml(useTranslations(locale).header.contact)}</a></p>
</body>
</html>`;

  return new Response(html, {
    status,
    headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' },
  });
}

export const POST: APIRoute = async ({ request }) => {
  let formData: FormData;

  try {
    formData = await request.formData();
  } catch {
    const t = useTranslations('es');
    return respond(request, t.contact.form.invalid, 400, 'es');
  }

  const locale = getLocale(readField(formData, 'locale'));
  const t = useTranslations(locale);

  if (readField(formData, HONEYPOT_FIELD)) {
    return respond(request, t.contact.form.success, 200, locale);
  }

  const name = oneLine(readField(formData, 'name'));
  const email = oneLine(readField(formData, 'email')).toLowerCase();
  const message = readField(formData, 'message');
  const privacy = formData.get('privacy');
  const privacyAccepted = privacy === 'on' || privacy === 'yes' || privacy === 'true' || privacy === '1';

  if (!name || name.length > 200 || !email || email.length > 320 || !EMAIL_PATTERN.test(email) || message.length > 5000 || !privacyAccepted) {
    return respond(request, t.contact.form.invalid, 400, locale);
  }

  if (!EMAIL_USER || !EMAIL_PASS) {
    console.error('Contact form is missing EMAIL_USER or EMAIL_PASS.');
    return respond(request, t.contact.form.error, 500, locale);
  }

  const transporter = nodemailer.createTransport({
    host: 'smtp.gmail.com',
    port: 587,
    secure: false,
    requireTLS: true,
    auth: {
      user: EMAIL_USER,
      pass: EMAIL_PASS,
    },
  });

  try {
    await transporter.sendMail({
      from: `${company.name} <${EMAIL_USER}>`,
      to: company.email,
      replyTo: email,
      subject: `${company.name} · ${name.slice(0, 120)}`,
      text: `${name} <${email}>\n\n${message}`,
    });
  } catch (error) {
    console.error('Failed to send contact form email.', error);
    return respond(request, t.contact.form.error, 500, locale);
  }

  return respond(request, t.contact.form.success, 200, locale);
};
