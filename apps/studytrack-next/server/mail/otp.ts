import "server-only";
import { after } from "next/server";
import { createTransport } from "nodemailer";
import { settings } from "@/server/config/runtime";

const smtp = settings.smtp;
const mail = smtp && createTransport({
  host: smtp.SMTP_HOST,
  port: smtp.SMTP_PORT,
  secure: smtp.SMTP_PORT === 465,
  requireTLS: smtp.SMTP_PORT !== 465,
  tls: { minVersion: "TLSv1.2", rejectUnauthorized: true },
  auth: { user: smtp.SMTP_USERNAME, pass: smtp.SMTP_PASSWORD },
  connectionTimeout: 5000,
  greetingTimeout: 5000,
  socketTimeout: 8000,
  disableFileAccess: true,
  disableUrlAccess: true,
  logger: false,
  debug: false,
});

export function sendCodeAfterResponse(email: string, code: string, kind: "verify" | "reset") {
  if (!mail || !smtp) return;
  const from = { name: smtp.MAIL_FROM_NAME ?? "StudyTrack Manager", address: smtp.MAIL_FROM };
  after(async () => {
    try {
      const purpose = kind === "verify" ? "Verify your StudyTrack Manager account" : "Reset your StudyTrack Manager password";
      await mail.sendMail({
        from,
        to: email,
        subject: "Your StudyTrack Manager verification code",
        text: `${purpose}\n\nYour one-time code is: ${code}\n\nThis code expires in 10 minutes.`,
      });
    } catch {
      console.error("Identity email delivery failed.");
    }
  });
}
