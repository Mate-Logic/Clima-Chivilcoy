import type { CurrentWeather } from "./types";

const show = (value: number | null, unit: string) =>
  value === null ? "sin dato" : `${value} ${unit}`;

export function renderWeatherMarkdown(weather: CurrentWeather): string {
  const alerts = weather.alerts.map(
    (alert) => `- ${alert.title} (nivel ${alert.level})`,
  );
  const forecast = weather.smnForecast.map(
    (item) =>
      `- ${item.dayName}, ${item.period}: ${item.condition}, ${show(item.temp, "°C")}`,
  );

  return [
    "# Clima en Chivilcoy, Buenos Aires",
    "",
    `Datos de ${weather.stationCount} estaciones locales. Actualizado: ${weather.fetchedAt}.`,
    "",
    "## Condiciones actuales",
    "",
    `- Temperatura: ${show(weather.temperature, "°C")}`,
    `- Sensación térmica: ${show(weather.feelsLike, "°C")}`,
    `- Humedad: ${show(weather.humidity, "%")}`,
    `- Punto de rocío: ${show(weather.dewpoint, "°C")}`,
    `- Presión: ${show(weather.pressure, "hPa")}`,
    `- Viento: ${show(weather.windAvg, "km/h")}`,
    `- Lluvia de hoy: ${show(weather.rainToday, "mm")}`,
    "",
    "## Alertas del SMN",
    "",
    ...(weather.smnAlertsUnavailable
      ? [
          "No se pudieron consultar las alertas del SMN. Consultalas en https://www.smn.gob.ar/alertas",
        ]
      : []),
    ...(alerts.length > 0 || weather.smnAlertsUnavailable
      ? alerts
      : ["Sin alertas vigentes."]),
    "",
    "## Pronóstico extendido del SMN",
    "",
    ...(forecast.length > 0 ? forecast : ["Sin datos."]),
    "",
  ].join("\n");
}
