import { weatherRequest } from "../server/weather";
import { samples, type Case } from "./case";
import { type Entry, type Stage } from "./trace";

type Props = {
  stage: Stage;
  file: Case;
  connected: boolean;
  seen: Entry[];
  at: number;
};
type Field = [string, string];

export function StepDetails({ stage, file, connected, seen, at }: Props) {
  const history = seen.filter((e) => e.stage === stage);
  const event = history.at(-1);
  const complete = event && at >= event.at + (event.durationMs ?? 0);
  const weather = seen.find((e) => e.stage === "forecast");
  const ready = weather && at >= weather.at + (weather.durationMs ?? 0);
  const sample = samples[file.sample];
  const reading = ready ? file.conditions : undefined;
  const answer = seen
    .find((e) => e.action.startsWith("Exhibit A · "))
    ?.action.slice("Exhibit A · ".length);
  const slips = seen.filter((e) => e.action.startsWith("Hurry slip")).length;
  const fields: Field[] = [];
  const add = (label: string, value: string) => fields.push([label, value]);
  const last = complete ? event.action : "No result yet";
  const route =
    reading?.source === "Unavailable"
      ? "Indoor fallback"
      : !connected || file.useSample
        ? "Preset"
        : file.sample === "heat"
          ? "≥ 95°F"
          : file.sample === "cold"
            ? "≤ 32°F"
            : "Between 32°F and 95°F";
  switch (stage) {
    case "forecast": {
      const preset = !connected || file.useSample;
      const { params, endpoint, timeoutMs, revalidate } = weatherRequest;
      add(preset ? "API reference" : "Request", "GET " + endpoint);
      add(
        "Weather desk",
        `Pueblo, CO · ${params.latitude}, ${params.longitude}`,
      );
      add("Current fields", params.current.split(",").join(", "));
      add(
        "Policy",
        `${timeoutMs} ms timeout · ${revalidate / 60} min revalidation · 1 retry after 2s`,
      );
      if (preset) add("Source", "Sample · No API call");
      else if (reading)
        add(
          "Response",
          [
            reading.httpStatus && "HTTP " + reading.httpStatus,
            reading.failure ?? reading.source,
          ]
            .filter(Boolean)
            .join(" · "),
        );
      else
        add(
          "Response",
          seen[0]?.action.startsWith("Robot") ? "Skipped" : "No reading yet",
        );
      if (ready) {
        if (reading?.temp != null) {
          add(
            "Conditions",
            `${reading.temp}°F · wind ${reading.wind} mph · precipitation ${reading.precipitation} mm`,
          );
          add("Observed", `${reading.time} UTC · weather code ${reading.code}`);
        } else if (preset)
          add("Sample", sample.label + " · " + sample.temp + "°F");
        add("Challenge", route + " → " + sample.prompt);
      } else
        add("Routing", "≤ 32°F → frost · ≥ 95°F → heat · otherwise pigeon");
      break;
    }
    case "intake":
      add("Trigger", "office/started → verify");
      add("Case ID", file.id || "No case yet");
      add("Concurrency", "One verification per case");
      add(
        "Disposition",
        event?.action.startsWith("Robot")
          ? "NonRetriableError · Weather skipped"
          : last,
      );
      break;
    case "exhibit":
      add("Wait", "office/answered · Match data.caseId");
      add("Recovery", "Check stored answer every 10s · up to 30 windows");
      add("Prompt", ready ? sample.prompt : "Awaiting weather");
      add("Answer", answer ?? event?.action ?? "No exhibit filed");
      add(
        "Fan-out",
        "office/inspect × 4 → answer, weather, patience, paperwork",
      );
      break;
    case "hurry":
      add("Trigger", "office/hurry → expedite");
      add("Debounce", "2s quiet period · 6s maximum per case");
      add("Priority", "Expedited review +60 · ordinary inspection 0");
      add(
        "Activity",
        slips +
          " slips · " +
          (history.some(
            (e) =>
              e.primitive === "Debounce · Priority" ||
              e.action === "One expedited review filed",
          )
            ? "Priority review granted"
            : "No priority review recorded"),
      );
      break;
    case "batch":
      add("Input", "office/report · grouped by case ID");
      add("Flush", "4 reports or 2s → merge-dossier");
      add(
        "Batches",
        history.map((e) => e.action).join(" · ") || "No writes yet",
      );
      add(
        "Output",
        event?.outcome === "Complete"
          ? "office/dossier → verify"
          : "Waiting for all four reports",
      );
      break;
    case "clerk":
      add(
        "Evidence",
        answer
          ? answer + " · " + slips + " hurry slips so far"
          : "Awaiting exhibit",
      );
      add(
        "Evaluation",
        connected
          ? (history.find((e) => e.primitive === "Experiment")?.action ??
              "No evidence-fidelity score recorded")
          : "Template · No AI call",
      );
      add(
        "Finding",
        history.find(
          (e) =>
            !e.primitive &&
            !["Impatience recorded", "Suspiciously patient"].includes(e.action),
        )?.action ?? last,
      );
      break;
    case "stamp": {
      const delay = seen.find((e) =>
        [
          "One expedited review filed",
          "Impatience recorded",
          "Suspiciously patient",
        ].includes(e.action),
      );
      add("Wait", "sleepUntil · stamp-delay · 6s");
      add(
        "Scheduled",
        delay ? new Date(delay.at + 6000).toISOString() : "No stamp scheduled",
      );
      add("Cancellation", "office/withdrawn · Match data.caseId");
      add("Result", event?.action ?? "No stamp issued");
      break;
    }
    default:
      add("Worker", "office/inspect → inspect-" + stage);
      add("Queue", "One inspection per case at a time");
      add(
        "Input",
        stage === "answer"
          ? (answer ?? "Awaiting exhibit")
          : stage === "weather"
            ? ready
              ? (reading?.source ?? sample.label + " sample")
              : "Awaiting weather"
            : stage === "patience"
              ? slips + " slips so far"
              : "Case ID + exhibit",
      );
      if (event?.dispatchAt != null && !event.illustrative)
        add("Dispatch to start", event.at - event.dispatchAt + " ms");
      add("Report", last);
  }
  if (event?.illustrative)
    add("Source", "Illustrative · Simulation, not a recorded run");
  else if (event?.attempt != null || (complete && event.durationMs != null))
    add(
      "Execution",
      [
        event?.attempt && "Attempt " + event.attempt,
        complete && event.durationMs != null && event.durationMs + " ms",
        complete && event.outcome,
      ]
        .filter(Boolean)
        .join(" · "),
    );
  return (
    <dl className="step-details">
      {fields.map(([label, value]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
