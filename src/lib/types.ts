export interface Forecast {
  temperature: number | null;
  summary: string | null;
  icon: string | null;
  iconName?: string;
  iconTheme?: string;
  period: string | null;
  periodOffsetDays: number | null;
  condition: string | null;
  details: string[];
  stationName?: string;
  stationLocation?: string;
}

export interface StationSnapshot {
  key: "chivilcoy" | "inta" | "lw6eqg";
  name: string;
  url: string;
  updatedSeconds: number | null;
  temperature: number | null;
  temperatureMax: number | null;
  temperatureMin: number | null;
  humidity: number | null;
  dewpoint: number | null;
  feelsLike: number | null;
  pressure: number | null;
  windAvg: number | null;
  windGust: number | null;
  windDirection: number | null;
  rainToday: number | null;
}

export type SmnAlertLevel = "verde" | "amarillo" | "naranja" | "rojo";

export interface SmnAlert {
  id: string;
  type: "alerta" | "corto_plazo" | "temperatura";
  level: SmnAlertLevel;
  levelColor: string;
  title: string;
  event: string;
  description: string | null;
  instructions: string | null;
  timeFrame: string | null;
  startsAt: string | null;
  expiresAt: string | null;
  updatedAt: string | null;
}

export interface SmnForecastItem {
  date: string;
  dateLabel: string;
  dayName: string;
  period: string;
  temp: number | null;
  tempMin: number | null;
  tempMax: number | null;
  condition: string;
  icon: string;
  rainProb: number | null;
  rainProbLabel: string | null;
  wind: string | null;
  windSpeed: number | null;
  windDirection: string | null;
}

export interface CurrentWeather {
  source: string;
  fetchedAt: string;
  sourceUpdatedSeconds: number | null;
  temperature: number | null;
  temperatureMax: number | null;
  temperatureMin: number | null;
  feelsLike: number | null;
  humidity: number | null;
  humidityMax: number | null;
  humidityMin: number | null;
  dewpoint: number | null;
  dewpointTrend: string | null;
  pressure: number | null;
  pressureTrend: string | null;
  windAvg: number | null;
  windMax: number | null;
  windRun: number | null;
  rainToday: number | null;
  rainMonth: number | null;
  rainRate: number | null;
  sunrise: string | null;
  sunset: string | null;
  daylight: string | null;
  moonPhase: string | null;
  moonLuminance: number | null;
  moonrise: string | null;
  moonset: string | null;
  forecast: Forecast;
  sources: StationSnapshot[];
  stationCount: number;
  alerts: SmnAlert[];
  smnAlertsUnavailable: boolean;
  smnForecast: SmnForecastItem[];
}
