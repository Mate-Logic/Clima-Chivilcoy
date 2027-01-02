export interface MaterialWeatherIcon {
  icon: string;
  theme: string;
}

export function getConditionMaterialIcon(
  cond: string | null | undefined,
  isNight = false,
): MaterialWeatherIcon {
  const text = String(cond ?? "").toLowerCase();

  if (text.includes("tormenta") || text.includes("thunder")) {
    return { icon: "thunderstorm", theme: "thunderstorm" };
  }
  if (
    text.includes("lluvia") ||
    text.includes("chaparron") ||
    text.includes("rain") ||
    text.includes("shower") ||
    text.includes("llovizna")
  ) {
    return { icon: "rainy", theme: "rainy" };
  }
  if (text.includes("nieve") || text.includes("snow") || text.includes("nevada")) {
    return { icon: "weather_snowy", theme: "weather_snowy" };
  }
  if (
    text.includes("niebla") ||
    text.includes("neblina") ||
    text.includes("fog") ||
    text.includes("haze")
  ) {
    return { icon: "foggy", theme: "foggy" };
  }
  if (text.includes("ventoso") || text.includes("windy")) {
    return { icon: "air", theme: "air" };
  }
  if (
    text.includes("parcialmente") ||
    text.includes("algo nublado") ||
    text.includes("partly") ||
    text.includes("intervalos")
  ) {
    return isNight
      ? { icon: "nights_stay", theme: "partly_cloudy_night" }
      : { icon: "partly_cloudy_day", theme: "partly_cloudy_day" };
  }
  if (
    text.includes("mayormente nublado") ||
    text.includes("nublado") ||
    text.includes("cubierto") ||
    text.includes("cloud") ||
    text.includes("overcast")
  ) {
    return { icon: "cloud", theme: "cloud" };
  }
  if (
    text.includes("despejado") ||
    text.includes("soleado") ||
    text.includes("clear") ||
    text.includes("sunny")
  ) {
    return isNight
      ? { icon: "nights_stay", theme: "clear_night" }
      : { icon: "wb_sunny", theme: "wb_sunny" };
  }

  return isNight
    ? { icon: "nights_stay", theme: "clear_night" }
    : { icon: "wb_sunny", theme: "wb_sunny" };
}
