/** Public integrations only. No account authentication, OAuth flow, or access tokens are used. */
export type WeatherSnapshot = { temperature:number; apparentTemperature:number; windSpeed:number; code:number; latitude:number; longitude:number; timezone?:string; updatedAt:string };

/** Uses device location only after the operating system/browser asks permission. Coordinates are never persisted. */
export async function getWeather(): Promise<WeatherSnapshot> {
  if (!navigator.geolocation) throw new Error("Location is not available on this device.");
  const position = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 12000, maximumAge: 15 * 60 * 1000 }));
  const { latitude, longitude } = position.coords;
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,wind_speed_10m,weather_code&timezone=auto`;
  const response = await fetch(url, { signal: AbortSignal.timeout(15000) });
  if (!response.ok) throw new Error(`Weather service returned ${response.status}.`);
  const data = await response.json();
  if (!data?.current || typeof data.current.temperature_2m !== "number") throw new Error("Weather service returned incomplete data.");
  return { temperature: data.current.temperature_2m, apparentTemperature: data.current.apparent_temperature, windSpeed: data.current.wind_speed_10m, code: data.current.weather_code, latitude, longitude, timezone: data.timezone, updatedAt: new Date().toISOString() };
}
