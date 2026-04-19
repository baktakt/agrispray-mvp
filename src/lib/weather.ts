export interface WeatherData {
  windSpeed: number;
  temperature: number;
  source: string;
}

export interface ComplianceCheck {
  windOk: boolean;
  tempOk: boolean;
  windLimit?: number;
  minTemp?: number;
  maxTemp?: number;
  overall: 'compliant' | 'warning' | 'non-compliant';
  warnings: string[];
}

/**
 * Fetch current weather from Open-Meteo (no API key needed).
 */
export async function fetchWeather(lat: number, lon: number): Promise<WeatherData | null> {
  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=wind_speed_10m,temperature_2m&timezone=auto`
    );
    const data = await res.json();
    return {
      windSpeed: Math.round(data.current?.wind_speed_10m ?? 0),
      temperature: Math.round(data.current?.temperature_2m ?? 0),
      source: 'Open-Meteo',
    };
  } catch {
    return null;
  }
}

/**
 * Check spray compliance against weather and product limits.
 */
export function checkCompliance(
  weather: WeatherData,
  limits: { maxWindKmh?: number; minTempC?: number; maxTempC?: number }
): ComplianceCheck {
  const warnings: string[] = [];
  const windLimit = limits.maxWindKmh ?? 15; // EU default
  const minTemp = limits.minTempC ?? 5;
  const maxTemp = limits.maxTempC ?? 30;

  const windOk = weather.windSpeed <= windLimit;
  const tempOk = weather.temperature >= minTemp && weather.temperature <= maxTemp;

  if (!windOk) warnings.push(`Wind ${weather.windSpeed} km/h exceeds limit of ${windLimit} km/h`);
  if (weather.temperature < minTemp) warnings.push(`Temperature ${weather.temperature}°C below minimum ${minTemp}°C`);
  if (weather.temperature > maxTemp) warnings.push(`Temperature ${weather.temperature}°C above maximum ${maxTemp}°C`);

  // Wind at 80%+ of limit = warning
  const windWarning = windOk && weather.windSpeed >= windLimit * 0.8;
  if (windWarning) warnings.push(`Wind at ${Math.round(weather.windSpeed / windLimit * 100)}% of limit`);

  let overall: ComplianceCheck['overall'] = 'compliant';
  if (!windOk || !tempOk) overall = 'non-compliant';
  else if (windWarning) overall = 'warning';

  return { windOk, tempOk, windLimit, minTemp, maxTemp, overall, warnings };
}