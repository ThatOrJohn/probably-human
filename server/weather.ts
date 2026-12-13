import type { Case } from "../app/case";

export async function observe(): Promise<NonNullable<Case["conditions"]>> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.search = new URLSearchParams({
    // Department weather office in Pueblo, Colorado.
    latitude: "38.2544",
    longitude: "-104.6091",
    current: "temperature_2m,precipitation,wind_speed_10m,weather_code",
    temperature_unit: "fahrenheit",
    wind_speed_unit: "mph",
  }).toString();
  const response = await fetch(url, {
    signal: AbortSignal.timeout(2500),
    next: { revalidate: 600 },
  });
  if (!response.ok) throw Error("Weather office unavailable");
  const { current } = await response.json();
  const {
    temperature_2m: temp,
    precipitation,
    wind_speed_10m: wind,
    weather_code: code,
    time,
  } = current;
  if (
    ![temp, precipitation, wind, code].every(Number.isFinite) ||
    typeof time !== "string"
  )
    throw Error("Incomplete weather");
  return { temp, precipitation, wind, code, time, source: "Open-Meteo" };
}
