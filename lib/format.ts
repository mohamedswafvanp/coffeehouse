export const SHOP_TIMEZONE = "Asia/Kolkata";

function asDate(date: Date | string) {
  return typeof date === "string" ? new Date(date) : date;
}

export function shopDate(date: Date | string = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: SHOP_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(asDate(date));
}

export function shopDateTime(date: Date | string = new Date()) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: SHOP_TIMEZONE,
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(asDate(date));
}

export function shopTime(date: Date | string = new Date()) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: SHOP_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(asDate(date));
}

export function startOfShopDay(dateString: string) {
  return new Date(`${dateString}T00:00:00+05:30`);
}

export function endOfShopDay(dateString: string) {
  return new Date(`${dateString}T23:59:59.999+05:30`);
}

export function addShopDays(dateString: string, days: number) {
  const date = startOfShopDay(dateString);
  date.setUTCDate(date.getUTCDate() + days);
  return shopDate(date);
}

export function dateRange(preset: "today" | "week" | "month", reference = new Date()) {
  const today = shopDate(reference);
  if (preset === "week") {
    const day = startOfShopDay(today).getUTCDay();
    const mondayOffset = (day + 6) % 7;
    return { from: addShopDays(today, -mondayOffset), to: today };
  }
  if (preset === "month") return { from: `${today.slice(0, 7)}-01`, to: today };
  return { from: today, to: today };
}

export function formatMoney(paise: number) {
  const amount = paise / 100;
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: Number.isInteger(amount) ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(amount);
}
