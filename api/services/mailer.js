import nodemailer from "nodemailer";

const APP_NAME = process.env.APP_NAME || "Aashiana";

let transporter = null;

const isConfigured = () =>
  Boolean(
    process.env.SMTP_HOST &&
      process.env.SMTP_USER &&
      process.env.SMTP_PASS,
  );

const getTransporter = () => {
  if (!isConfigured()) return null;
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure: port === 465,
      requireTLS: port !== 465 && process.env.NODE_ENV === "production",
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 30_000,
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
};

export const getPasswordResetUrl = (token) => {
  if (!isConfigured() || !process.env.APP_URL) return null;
  try {
    const base = new URL(process.env.APP_URL);
    if (
      !["http:", "https:"].includes(base.protocol) ||
      (process.env.NODE_ENV === "production" && base.protocol !== "https:") ||
      base.username ||
      base.password ||
      base.pathname !== "/" ||
      base.search ||
      base.hash
    ) {
      return null;
    }
    const url = new URL("/reset-password", base);
    url.hash = new URLSearchParams({ token }).toString();
    return url.href;
  } catch {
    return null;
  }
};

export const sendPasswordResetEmail = async ({ to, url, expiresInMinutes }) => {
  try {
    await getTransporter().sendMail({
      from: process.env.SMTP_FROM || process.env.SMTP_USER,
      to: { address: to },
      subject: `Reset your ${APP_NAME} password`,
      text: [
        `We received a password reset request for your ${APP_NAME} account.`,
        "",
        url,
        "",
        `This link expires in ${expiresInMinutes} minutes and can be used once.`,
        "If you did not request this reset, you can ignore this email.",
      ].join("\n"),
    });
    return true;
  } catch {
    console.error("Password reset email delivery failed");
    return false;
  }
};

/**
 * Best-effort inquiry notification. Returns false when SMTP is not configured
 * or delivery fails; callers should never block or fail the request on this.
 */
export const sendInquiryNotification = async ({ to, inquiry, listing }) => {
  const mailer = getTransporter();
  if (!mailer || !to) return false;

  const from = process.env.SMTP_FROM || process.env.SMTP_USER;

  try {
    await mailer.sendMail({
      from,
      to,
      replyTo: inquiry.email || undefined,
      subject: `New inquiry: ${listing.name}`,
      text: [
        `You received a new inquiry for "${listing.name}".`,
        "",
        `Name: ${inquiry.name}`,
        `Phone: ${inquiry.phone}`,
        inquiry.email ? `Email: ${inquiry.email}` : null,
        "",
        inquiry.message,
        "",
        `View and manage this inquiry in your ${APP_NAME} inbox.`,
      ]
        .filter(Boolean)
        .join("\n"),
    });
    return true;
  } catch {
    console.error("Inquiry email delivery failed");
    return false;
  }
};
