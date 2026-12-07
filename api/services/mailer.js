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
      auth: {
        user: process.env.SMTP_USER,
        pass: process.env.SMTP_PASS,
      },
    });
  }
  return transporter;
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
  } catch (err) {
    console.error("Inquiry email failed:", err.message);
    return false;
  }
};
