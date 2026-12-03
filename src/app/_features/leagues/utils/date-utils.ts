import "server-only";
import { cookies } from "next/headers";
import { formatInTimeZone, fromZonedTime, toZonedTime } from "date-fns-tz";

function resolveValidTimezone(
  candidate: string | undefined,
  fallback = "UTC",
): string {
  if (!candidate) return fallback;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: candidate });
    return candidate;
  } catch {
    return fallback;
  }
}

export async function formatToUserTimezone(
  date: Date | string | null | undefined,
) {
  if (!date) return { dateStr: "", timeStr: "" };

  const cookieStore = await cookies();
  const timezone = resolveValidTimezone(
    cookieStore.get("user-timezone")?.value,
    "UTC",
  );

  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return { dateStr: "", timeStr: "" };

  const dateStr = d.toLocaleDateString("en-CA", { timeZone: timezone });
  const timeStr = d.toLocaleTimeString("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return { dateStr, timeStr };
}

export async function convertToUTC(
  dateStr: string,
  timeStr: string,
  leagueTimezone = "America/Los_Angeles",
): Promise<Date> {
  const timezone = resolveValidTimezone(leagueTimezone, "America/Los_Angeles");
  const localDateTime = `${dateStr.split("T")[0]}T${timeStr.length === 5 ? timeStr + ":00" : timeStr}`;
  return fromZonedTime(localDateTime, timezone);
}

export async function formatToLeagueTimezone(
  timeStr: string,
  leagueTimezone: string,
): Promise<string> {
  const cookieStore = await cookies();
  const viewerTimezone = resolveValidTimezone(
    cookieStore.get("user-timezone")?.value,
    "UTC",
  );
  const safeLeagueTimezone = resolveValidTimezone(
    leagueTimezone,
    "America/Los_Angeles",
  );

  const today = new Date().toISOString().split("T")[0];
  const leagueDateTime = `${today}T${timeStr}`;
  const leagueDate = toZonedTime(leagueDateTime, safeLeagueTimezone);

  return formatInTimeZone(leagueDate, viewerTimezone, "h:mm a z");
}

export async function formatDateToLeagueTimezone(
  date: Date | string | null | undefined,
  leagueTimezone = "America/Los_Angeles",
) {
  if (!date) return { dateStr: "", timeStr: "" };

  const timezone = resolveValidTimezone(leagueTimezone, "America/Los_Angeles");
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return { dateStr: "", timeStr: "" };

  const dateStr = d.toLocaleDateString("en-CA", { timeZone: timezone });
  const timeStr = d.toLocaleTimeString("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });

  return { dateStr, timeStr };
}
