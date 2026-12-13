import assert from "node:assert/strict";
import test from "node:test";

test("Workers AI usage reaches Inngest step metadata", async (t) => {
  process.env.INNGEST_DEV = "1";
  process.env.CLOUDFLARE_ACCOUNT_ID = "a".repeat(32);
  process.env.CLOUDFLARE_API_TOKEN = "test";
  // Use the app's provider, with a separate client to avoid network exports.
  const { office } = await import("../server/client.ts");
  const { Inngest } = await import("inngest");
  const client = new Inngest({ id: office.id, isDev: true });
  const { cloudClerk } = await import("../server/cloudflare.ts");
  const { serve } = await import("inngest/next");
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({
      success: true,
      result: {
        response: "private output",
        usage: { prompt_tokens: 21, completion_tokens: 9, total_tokens: 30 },
      },
    }),
  );
  const fn = client.createFunction(
    { id: "trace-test", triggers: [] },
    ({ step }) => step.run("bureaucrat", () =>
      cloudClerk("bureaucrat", { item: "Ice cube", count: 7, verdict: "test" }),
    ),
  );
  const { POST } = serve({ client, functions: [fn] });
  const event = { name: "test", data: {} };
  const request = new Request(
    `http://localhost/api/inngest?fnId=${client.id}-trace-test&stepId=step`,
    {
      method: "POST",
      headers: {
        "content-type": "application/json",
        traceparent: "00-0123456789abcdef0123456789abcdef-0123456789abcdef-01",
      },
      body: JSON.stringify({
        version: 2,
        event,
        events: [event],
        steps: {},
        ctx: {
          run_id: "01J00000000000000000000000",
          attempt: 0,
          stack: { stack: [], current: 0 },
        },
      }),
    },
  );
  const response = await POST(request);
  assert.equal(response.status, 206);
  const [step] = await response.json();
  const ai = step.metadata.find((entry) => entry.kind === "inngest.ai");
  assert.equal(ai.scope, "step");
  assert.equal(ai.values.provider, "cloudflare");
  assert.equal(ai.values.operation_name, "chat");
  assert.equal(ai.values.request_model, "@cf/meta/llama-3.1-8b-instruct-fp8-fast");
  assert.equal(ai.values.input_tokens, 21);
  assert.equal(ai.values.output_tokens, 9);
  assert.equal(ai.values.total_tokens, 30);
  assert.doesNotMatch(JSON.stringify(ai), /private output/);
});
