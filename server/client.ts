import "@inngest/otel/node";
import { Inngest } from "inngest";
import { extendedTracesMiddleware } from "inngest/experimental";

export const office = new Inngest({
  id: "probably-human",
  aiMetadata: true,
  middleware: [extendedTracesMiddleware()],
});
