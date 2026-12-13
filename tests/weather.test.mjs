import assert from "node:assert/strict";
import test from "node:test";
import { observe } from "../server/weather.ts";

test("the weather desk requests current conditions for Pueblo", async (t) => {
  t.mock.method(globalThis, "fetch", async (url) => {
    assert.equal(url.origin, "https://api.open-meteo.com");
    assert.equal(url.searchParams.get("latitude"), "38.2544");
    assert.equal(url.searchParams.get("longitude"), "-104.6091");
    assert.equal(url.searchParams.get("temperature_unit"), "fahrenheit");
    return Response.json({
      current: {
        temperature_2m: 31,
        precipitation: 0,
        wind_speed_10m: 4,
        weather_code: 0,
        time: "2026-12-13T00:45",
      },
    });
  });
  const reading = await observe();
  assert.equal(reading.source, "Open-Meteo");
  assert.equal(reading.temp, 31);
});

test("incomplete readings trigger the weather desk's retry path", async (t) => {
  t.mock.method(globalThis, "fetch", async () =>
    Response.json({ current: { temperature_2m: null } }),
  );
  await assert.rejects(observe(), /Incomplete weather/);
});
