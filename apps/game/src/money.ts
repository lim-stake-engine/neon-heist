export type MoneyLocale = "en" | "ru";

export function formatMicro(micro: bigint, locale: MoneyLocale, currency = ""): string {
  const sign = micro < 0n ? "−" : "";
  const absolute = micro < 0n ? -micro : micro;
  const whole = absolute / 1_000_000n;
  const fraction = String(absolute % 1_000_000n).padStart(6, "0").replace(/0+$/, "");
  const grouped = new Intl.NumberFormat(locale, { maximumFractionDigits: 0 }).format(whole);
  const number = `${sign}${grouped}${fraction ? `${locale === "ru" ? "," : "."}${fraction}` : ""}`;
  return currency ? `${number} ${currency === "USD" ? "$" : currency}` : number;
}
