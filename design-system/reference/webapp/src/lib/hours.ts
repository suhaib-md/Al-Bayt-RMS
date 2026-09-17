import type { OperatingHour } from "@/types/sanity";

const DAYS = [
  "Sunday",
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
];

function timeToMinutes(timeStr: string): number {
  const [hours, minutes] = timeStr.split(":").map(Number);
  return hours * 60 + minutes;
}

export function isRestaurantOpen(operatingHours: OperatingHour[]): boolean {
  if (!operatingHours?.length) return false;

  const now = new Date();
  const dayName = DAYS[now.getDay()];
  const currentMinutes = now.getHours() * 60 + now.getMinutes();

  const todayHours = operatingHours.find((h) => h.day === dayName);
  if (!todayHours || todayHours.isClosed) return false;

  const open = timeToMinutes(todayHours.openTime);
  const close = timeToMinutes(todayHours.closeTime);

  return currentMinutes >= open && currentMinutes < close;
}

export function getTodayHours(
  operatingHours: OperatingHour[]
): OperatingHour | null {
  if (!operatingHours?.length) return null;
  const now = new Date();
  const dayName = DAYS[now.getDay()];
  return operatingHours.find((h) => h.day === dayName) ?? null;
}

export function formatHoursDisplay(timeStr: string): string {
  const [hoursStr, minutesStr] = timeStr.split(":");
  const hours = parseInt(hoursStr, 10);
  const minutes = parseInt(minutesStr, 10);
  const period = hours >= 12 ? "PM" : "AM";
  const displayHours = hours % 12 || 12;
  const displayMinutes = minutes === 0 ? "" : `:${minutesStr}`;
  return `${displayHours}${displayMinutes} ${period}`;
}
