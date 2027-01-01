import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import nodemailer from "nodemailer";

interface ContactPayload {
  fullName?: string;
  email?: string;
  phone?: string;
  companyName?: string;
  division?: string;
  message?: string;
  website?: string;
  formLoadedAt?: number;
}

const RATE_MAP = new Map<string, number[]>();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: NextRequest) {
  const ip =
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const now = Date.now();
  const recent = (RATE_MAP.get(ip) || []).filter((ts) => now - ts < 15 * 60_000);
  if (recent.length >= 5) {
    return NextResponse.json(
      { ok: false, message: "Too many requests. Please try again in a few minutes." },
      { status: 429 }
    );
  }

  let body: ContactPayload;
  try {
    body = (await req.json()) as ContactPayload;
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid JSON payload." }, { status: 400 });
  }

  if (body.website && body.website.trim().length > 0) {
    return NextResponse.json({ ok: false, message: "Rejected." }, { status: 400 });
  }

  if (typeof body.formLoadedAt === "number" && now - body.formLoadedAt < 1200) {
    return NextResponse.json({ ok: false, message: "Please review before sending." }, { status: 429 });
  }

  const fullName = (body.fullName || "").trim();
  const email = (body.email || "").trim();
  const phone = (body.phone || "").trim();
  const companyName = (body.companyName || "").trim();
  const division = (body.division || "General Inquiry").trim();
  const message = (body.message || "").trim();

  if (fullName.length < 2 || fullName.length > 120) {
    return NextResponse.json(
      { ok: false, message: "Please provide your name (2–120 characters)." },
      { status: 400 }
    );
  }
  if (!EMAIL_RE.test(email)) {
    return NextResponse.json(
      { ok: false, message: "Please provide a valid email address." },
      { status: 400 }
    );
  }
  if (message.length < 10 || message.length > 3000) {
    return NextResponse.json(
      { ok: false, message: "Please enter a message (10–3000 characters)." },
      { status: 400 }
    );
  }

  recent.push(now);
  RATE_MAP.set(ip, recent);

  const id = crypto.randomUUID();
  const recipient = process.env.CONTACT_TO_EMAIL || "navistaragroups@gmail.com";

  // Optional SMTP delivery when configured in environment
  const smtpUser = process.env.SMTP_USER;
  const smtpPass = process.env.SMTP_PASS;
  let delivered = false;
  if (smtpUser && smtpPass) {
    try {
      const transporter = nodemailer.createTransport({
        service: "gmail",
        auth: { user: smtpUser, pass: smtpPass },
      });
      await transporter.sendMail({
        from: smtpUser,
        to: recipient,
        replyTo: email,
        subject: `[NAVISTARA GROUPS] Inquiry from ${fullName} — ${division}`,
        text: `Name: ${fullName}\nEmail: ${email}\nPhone: ${phone || "-"}\nCompany: ${companyName || "-"}\nDivision: ${division}\n\n${message}`,
      });
      delivered = true;
    } catch {
      delivered = false;
    }
  }

  return NextResponse.json({
    ok: true,
    id,
    delivered,
    message: "Thank you — your inquiry has been recorded. We will reply shortly.",
  });
}
