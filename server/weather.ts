import type { Case } from "../app/case";

// Public request settings shared with the workflow inspector.
export const weatherRequest = {
  endpoint: "https://api.open-meteo.com/v1/forecast",
  timeoutMs: 2500,
  revalidate: 600,
  params: {
    // Department weather office in Pueblo, Colorado.
    latitude: "38.2544",
    longitude: "-104.6091",
    current: "temperature_2m,precipitation,wind_speed_10m,weather_code",
    temperature_unit: "fahrenheit",
    wind_speed_unit: "mph",
  },
} as const;

export class WeatherError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function observe(): Promise<NonNullable<Case["conditions"]>> {
  const url = new URL(weatherRequest.endpoint);
  url.search = new URLSearchParams(weatherRequest.params).toString();
  const response = await fetch(url, {
    signal: AbortSignal.timeout(weatherRequest.timeoutMs),
    next: { revalidate: weatherRequest.revalidate },
  });
  if (!response.ok)
    throw new WeatherError("Weather office unavailable", response.status);
  const data = await response.json().catch(() => null);
  const current = data?.current ?? {};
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
    throw new WeatherError("Incomplete weather", response.status);
  return {
    httpStatus: response.status,
    temp,
    precipitation,
    wind,
    code,
    time,
    source: "Open-Meteo",
  };
}
