// Compare the installed Queue SDK with a candidate installed outside the project.
// Both clients use synthetic credentials and an in-memory HTTP stub; no data is sent.
const assert = require("node:assert/strict");
const path = require("node:path");

const candidatePath = process.argv[2];
if (!candidatePath) {
  throw new Error("Pass the absolute path to the candidate @vercel/queue package.");
}

const baseline = require("@vercel/queue");
const candidate = require(path.resolve(candidatePath));
const encode = (value) => Buffer.from(JSON.stringify(value)).toString("base64url");
const token = `${encode({ alg: "none" })}.${encode({ exp: Math.floor(Date.now() / 1000) + 3600 })}.synthetic`;
const message = { jobId: "job-test", itemId: "item-test", schoolId: "school-test" };

process.env.VERCEL_OIDC_TOKEN = token;
process.env.NODE_ENV = "production";
process.env.VERCEL_DEPLOYMENT_ID = "dpl_test";
delete process.env.VERCEL_OIDC_TOKEN_FILE;

async function exercise(queue) {
  const calls = [];
  global.fetch = async (url, init) => {
    calls.push({
      url: String(url),
      method: init.method,
      authorization: init.headers.get("authorization"),
      idempotency: init.headers.get("vqs-idempotency-key"),
      retention: init.headers.get("vqs-retention-seconds"),
      deployment: init.headers.get("vqs-deployment-id"),
      body: init.body ? Buffer.from(init.body).toString() : null,
    });
    return new Response(null, { status: init.method === "POST" ? 202 : 204 });
  };

  const client = new queue.QueueClient({
    region: "iad1",
    resolveBaseUrl: () => new URL("https://example.test"),
  });
  await client.send("ramu-report-publication", message, {
    idempotencyKey: message.itemId,
    retentionSeconds: 86_400,
  });
  assert.equal(calls[0].authorization, `Bearer ${token}`);
  assert.equal(calls[0].deployment, "dpl_test");
  assert.equal(calls[0].idempotency, message.itemId);
  assert.equal(calls[0].retention, "86400");

  async function callback(deliveryCount, fail) {
    let received;
    const handler = client.handleCallback(
      async (body) => {
        received = body;
        if (fail) throw new Error("synthetic publication failure");
      },
      {
        retry: (_error, metadata) => {
          if (metadata.deliveryCount >= 3) return { acknowledge: true };
          return { afterSeconds: Math.min(2 ** metadata.deliveryCount * 10, 300) };
        },
      },
    );
    const response = await handler({
      request: new Request("https://example.test/callback", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          "ce-type": "com.vercel.queue.v2beta",
          "ce-vqsqueuename": "ramu-report-publication",
          "ce-vqsconsumergroup": "test",
          "ce-vqsmessageid": "message-test",
          "ce-vqsreceipthandle": "receipt-test",
          "ce-vqsdeliverycount": String(deliveryCount),
        },
        body: JSON.stringify(message),
      }),
    });
    assert.equal(response.status, 200);
    assert.deepEqual(received, message);
  }

  await callback(1, false);
  assert.equal(calls[1].method, "DELETE");
  await callback(1, true);
  assert.equal(calls[2].method, "PATCH");
  assert.deepEqual(JSON.parse(calls[2].body), { visibilityTimeoutSeconds: 20 });
  await callback(3, true);
  assert.equal(calls[3].method, "DELETE");
  return calls.map(({ authorization, ...rest }) => rest);
}

(async () => {
  const originalFetch = global.fetch;
  try {
    const baselineResult = await exercise(baseline);
    const candidateResult = await exercise(candidate);
    assert.deepEqual(candidateResult, baselineResult);
    console.log("Queue compatibility checks passed for both installations.");
  } finally {
    global.fetch = originalFetch;
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
