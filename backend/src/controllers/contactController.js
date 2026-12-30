const config = require("../config");
const mailer = require("../services/mailer");
const asyncHandler = require("../utils/asyncHandler");

exports.submit = asyncHandler(async (req, res) => {
  const { configured, supportTo } = config.email;
  // The development mailer prints the body to the console. Never use it for support.
  if (!configured || !supportTo) {
    return res.status(503).json({ error: "Support email is unavailable." });
  }

  const { name, email, message } = req.body;
  try {
    const result = await mailer.send({
      to: supportTo,
      replyTo: email,
      subject: "HybridAgent support request",
      text: `Name: ${name}\nEmail: ${email}\n\n${message}`,
      signal: AbortSignal.timeout(10000),
    });
    if (result.ok && result.channel === "sendgrid") {
      return res.status(202).json({ accepted: true });
    }
  } catch {
    // Provider errors can contain customer information.
    console.error("Support email delivery could not be confirmed.");
  }
  return res.status(502).json({ error: "Could not confirm support email delivery." });
});
