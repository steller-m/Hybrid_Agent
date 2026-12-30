const test = require("node:test");
const assert = require("node:assert/strict");
const { once } = require("node:events");
const express = require("express");
const config = require("../src/config");
const routes = require("../src/routes/contactRoutes");
const { errorHandler } = require("../src/middleware/error");

test("POST /contact only confirms provider acceptance", async (t) => {
  const app = express();
  app.use(express.json());
  app.use("/contact", routes);
  app.use(errorHandler);
  const server = app.listen(0, "127.0.0.1");
  const originalEmail = config.email;
  const http = global.fetch;
  t.after(() => {
    config.email = originalEmail;
    global.fetch = http;
    server.close();
    server.closeAllConnections();
  });
  await once(server, "listening");

  const requests = [];
  config.email = {
    configured: true,
    sendgridApiKey: "dummy",
    from: "HybridAgent <sender@example.com>",
    supportTo: "support@example.com",
  };
  global.fetch = async (url, options) => {
    assert.equal(url, "https://api.sendgrid.com/v3/mail/send");
    requests.push(JSON.parse(options.body));
    return requests.length === 1 ? new Response(null, { status: 202 })
      : new Response("private provider detail", { status: 503 });
  };
  const draft = { name: " Alex ", email: "alex@example.com", message: " Need help " };
  const post = (body) => http(`http://127.0.0.1:${server.address().port}/contact`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  assert.equal((await post({ ...draft, message: "   " })).status, 400);
  config.email.configured = false;
  assert.equal((await post(draft)).status, 503);
  config.email.configured = true;
  config.email.supportTo = "";
  assert.equal((await post(draft)).status, 503);
  assert.equal(requests.length, 0);

  config.email.supportTo = "support@example.com";
  const accepted = await post({ ...draft, to: "other@example.com" });
  assert.equal(accepted.status, 202);
  assert.deepEqual(await accepted.json(), { accepted: true });
  assert.deepEqual(requests[0].personalizations, [{ to: [{ email: "support@example.com" }] }]);
  assert.equal(requests[0].reply_to.email, draft.email);
  assert.equal(requests[0].from.email, "sender@example.com");
  assert.equal(requests[0].content[0].value, "Name: Alex\nEmail: alex@example.com\n\nNeed help");

  const failed = await post(draft);
  assert.equal(failed.status, 502);
  assert.doesNotMatch(await failed.text(), /private provider detail/);
  assert.equal((await post(draft)).status, 429);
  assert.equal(requests.length, 2);
});
