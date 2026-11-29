const nodemailer = require("nodemailer");
const config = require("../config");

const password = process.env.SMTP_PASSWORD;
if (!password) {
  console.error("SMTP_PASSWORD is not set in this terminal environment.");
  process.exit(1);
}

const transporter = nodemailer.createTransport({
  host: config.smtp.host,
  port: config.smtp.port,
  secure: config.smtp.secure,
  requireTLS: !config.smtp.secure,
  auth: { user: config.smtp.user, pass: password }
});

async function sendTestEmail() {
  await transporter.verify();
  console.log("SMTP connection verified.");

  const result = await transporter.sendMail({
    from: config.smtp.from || config.smtp.user,
    to: config.contactEmail,
    subject: "[TEST] Sobhakrita SMTP configuration",
    text: [
      "SMTP test only. No customer action is required.",
      "Sent at: " + new Date().toISOString()
    ].join("\n")
  });

  console.log("Test email accepted for delivery to:", config.contactEmail);
  console.log("Message ID:", result.messageId);
}

sendTestEmail().catch(function (error) {
  console.error("SMTP test failed:", error.code || "UNKNOWN");
  console.error("Details:", error.message);
  if (error.responseCode) console.error("SMTP response code:", error.responseCode);
  process.exitCode = 1;
});
