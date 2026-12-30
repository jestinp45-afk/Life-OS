import { Capacitor } from "@capacitor/core";
import { getNativeCurrentLocation } from "./nativeRuntime";

export type WeatherSnapshot = {
  temperature: number;
  apparentTemperature: number;
  windSpeed: number;
  code: number;
  location: string;
  timezone?: string;
  updatedAt: string;
};

async function fetchWeather(latitude: number, longitude: number, location: string): Promise<WeatherSnapshot> {
  if (!navigator.onLine) throw new Error("You are offline. Weather needs an internet connection.");
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,apparent_temperature,wind_speed_10m,weather_code&timezone=auto`;
  let response: Response;
  try { response = await fetch(url, { signal: AbortSignal.timeout(15000) }); }
  catch { throw new Error("The weather service could not be reached. Check your internet connection and try again."); }
  if (!response.ok) throw new Error(`Weather service is temporarily unavailable (HTTP ${response.status}).`);
  const data = await response.json();
  if (!data?.current || typeof data.current.temperature_2m !== "number") throw new Error("The weather service returned incomplete information.");
  return {
    temperature: data.current.temperature_2m,
    apparentTemperature: Number(data.current.apparent_temperature),
    windSpeed: Number(data.current.wind_speed_10m),
    code: Number(data.current.weather_code),
    location,
    timezone: data.timezone,
    updatedAt: new Date().toISOString(),
  };
}

/** Uses native Android location after the app has requested location permission. Coordinates are not persisted. */
export async function getWeather(): Promise<WeatherSnapshot> {
  if (!navigator.onLine) throw new Error("You are offline. Weather needs an internet connection.");
  let latitude: number, longitude: number;
  if (Capacitor.isNativePlatform() && Capacitor.getPlatform() === "android") {
    const position = await getNativeCurrentLocation();
    if (!position) throw new Error("Android location is unavailable. Enter a city to check weather without location permission.");
    latitude = position.latitude; longitude = position.longitude;
  } else {
    if (!navigator.geolocation) throw new Error("Automatic location is unavailable. Enter a city instead.");
    const position = await new Promise<GeolocationPosition>((resolve, reject) => navigator.geolocation.getCurrentPosition(resolve, reject, { enableHighAccuracy: false, timeout: 12000, maximumAge: 15 * 60 * 1000 }));
    latitude = position.coords.latitude; longitude = position.coords.longitude;
  }
  return fetchWeather(latitude, longitude, "Current location");
}

/** Manual city fallback uses network access only; it does not need device location permission. */
export async function getWeatherForCity(city: string): Promise<WeatherSnapshot> {
  const name = city.trim();
  if (name.length < 2) throw new Error("Enter a city or town name.");
  if (!navigator.onLine) throw new Error("You are offline. City weather lookup needs an internet connection.");
  let response: Response;
  try { response = await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(name)}&count=1&language=en&format=json`, { signal: AbortSignal.timeout(12000) }); }
  catch { throw new Error("The location search service could not be reached."); }
  if (!response.ok) throw new Error("City search is temporarily unavailable.");
  const data = await response.json();
  const place = data?.results?.[0];
  if (!place) throw new Error(`No matching city was found for “${name}”.`);
  const label = [place.name, place.admin1, place.country].filter(Boolean).join(", ");
  return fetchWeather(Number(place.latitude), Number(place.longitude), label);
}
