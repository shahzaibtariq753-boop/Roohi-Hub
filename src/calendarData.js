export const HIJRI_MONTHS = [
  "Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani",
  "Jumada al-Awwal", "Jumada al-Thani", "Rajab", "Sha'ban",
  "Ramadan", "Shawwal", "Dhul-Qadah", "Dhul-Hijjah",
];

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

const DAY_MS = 86400000;

function dateOnly(date) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate());
}

export function dateKey(date) {
  const d = dateOnly(date);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function parseDateKey(value) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function addDays(date, amount) {
  const result = dateOnly(date);
  result.setDate(result.getDate() + amount);
  return result;
}

export function daysBetween(a, b) {
  return Math.round((dateOnly(b) - dateOnly(a)) / DAY_MS);
}

export function shiftMonth(date, amount) {
  return new Date(date.getFullYear(), date.getMonth() + amount, 1);
}

export function shiftHijriMonth(hijriMonth, amount) {
  const absolute = (hijriMonth.year - 1) * 12 + (hijriMonth.month - 1) + amount;
  return {
    year: Math.floor(absolute / 12) + 1,
    month: ((absolute % 12) + 12) % 12 + 1,
  };
}

export function formatHijriMonth(hijriMonth) {
  return `${HIJRI_MONTHS[hijriMonth.month - 1]} ${hijriMonth.year} AH`;
}

// Tabular Islamic civil calendar. It is deterministic and useful for planning;
// moon-sighting can move a Hijri date by one day.
export function gregorianToHijri(date, adjustment = 0) {
  const d = dateOnly(date);
  const adjusted = addDays(d, adjustment);
  if (adjustment !== 0) {
    return gregorianToHijri(adjusted, 0);
  }

  try {
    const formatter = new Intl.DateTimeFormat("en-u-ca-islamic-umalqura", {
      year: "numeric",
      month: "numeric",
      day: "numeric",
    });
    if (formatter.resolvedOptions().calendar === "islamic-umalqura") {
      const parts = Object.fromEntries(formatter.formatToParts(d).map((part) => [part.type, part.value]));
      const month = Number(parts.month);
      const day = Number(parts.day);
      const year = Number(parts.year);
      if (month >= 1 && month <= 12 && day >= 1 && year > 0) {
        return { year, month, day, monthName: HIJRI_MONTHS[month - 1] };
      }
    }
  } catch {
    // Fall back to the deterministic tabular calculation below.
  }
  const y = d.getFullYear();
  const m = d.getMonth() + 1;
  const day = d.getDate();
  const a = Math.floor((14 - m) / 12);
  const yy = y + 4800 - a;
  const mm = m + 12 * a - 3;
  const jd = day + Math.floor((153 * mm + 2) / 5)
    + 365 * yy + Math.floor(yy / 4)
    - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
  const islamic = Math.floor((jd - 1948439.5) / 29.530588853);
  const monthStart = 1948439.5 + islamic * 29.530588853;
  const year = Math.floor(islamic / 12) + 1;
  const month = (islamic % 12) + 1;
  const hijriDay = Math.floor(jd - monthStart) + 1;
  return { year, month, day: hijriDay, monthName: HIJRI_MONTHS[month - 1] };
}

export function hijriToGregorian(hijriMonth, day = 1) {
  const approximate = new Date(
    622,
    6,
    19 + ((hijriMonth.year - 1) * 12 + hijriMonth.month - 1) * 29.530588853 + day - 1,
  );
  for (let offset = -5; offset <= 5; offset += 1) {
    const candidate = addDays(approximate, offset);
    const converted = gregorianToHijri(candidate);
    if (
      converted.year === hijriMonth.year
      && converted.month === hijriMonth.month
      && converted.day === day
    ) {
      return candidate;
    }
  }
  return approximate;
}

export function formatHijri(hijri) {
  return `${hijri.day} ${hijri.monthName} ${hijri.year} AH`;
}

export function getIslamicEvents(hijri) {
  const events = [];
  const add = (title, kind, description) => events.push({ title, kind, description });
  if (hijri.month === 9 && hijri.day === 1) add("Ramadan begins", "ramadan", "The blessed month of fasting begins.");
  if (hijri.month === 9 && hijri.day === 27) add("Laylat al-Qadr (estimated)", "night", "The Night of Power is commonly sought in the last ten nights.");
  if (hijri.month === 10 && hijri.day === 1) add("Eid-ul-Fitr", "eid", "The celebration marking the completion of Ramadan.");
  if (hijri.month === 12 && hijri.day >= 8 && hijri.day <= 13) add(hijri.day === 9 ? "Day of Arafah" : "Hajj days", "hajj", "Days of Hajj; the 9th is the Day of Arafah.");
  if (hijri.month === 12 && hijri.day === 10) add("Eid-ul-Adha", "eid", "The festival of sacrifice and completion of Hajj.");
  if (hijri.month === 1 && hijri.day === 1) add("Islamic New Year", "year", "The beginning of the new Hijri year.");
  if (hijri.month === 1 && hijri.day === 10) add("Ashura", "fast", "The 10th of Muharram; a significant day of voluntary fasting.");
  if (hijri.month === 3 && hijri.day === 12) add("Mawlid-un-Nabi", "prophet", "Commemoration of the birth of Prophet Muhammad (peace be upon him).");
  return events;
}

export function getFastingReminders(hijri, date) {
  const reminders = [];
  if (date.getDay() === 1) reminders.push({ id: "monday", title: "Monday Sunnah fast", description: "Optional fasting on Monday." });
  if (date.getDay() === 4) reminders.push({ id: "thursday", title: "Thursday Sunnah fast", description: "Optional fasting on Thursday." });
  if ([13, 14, 15].includes(hijri.day)) reminders.push({ id: "ayyam", title: "Ayyam-ul-Beed", description: "Optional fasting on the 13th, 14th and 15th of the Hijri month." });
  return reminders;
}

export function getMonthCells(monthDate) {
  const first = new Date(monthDate.getFullYear(), monthDate.getMonth(), 1);
  const start = addDays(first, -first.getDay());
  return Array.from({ length: 42 }, (_, index) => addDays(start, index));
}

export function getHijriMonthCells(hijriMonth, adjustment = 0) {
  const first = hijriToGregorian(hijriMonth);
  const monthDates = [];
  for (let offset = -5; offset <= 36; offset += 1) {
    const candidate = addDays(first, offset);
    const converted = gregorianToHijri(candidate, adjustment);
    if (converted.year === hijriMonth.year && converted.month === hijriMonth.month) {
      monthDates.push(candidate);
    }
  }
  const gridStart = addDays(monthDates[0] || first, -(monthDates[0] || first).getDay());
  return Array.from({ length: 42 }, (_, index) => addDays(gridStart, index));
}

export function getWeekCells(date) {
  const start = addDays(date, -date.getDay());
  return Array.from({ length: 7 }, (_, index) => addDays(start, index));
}

export function formatGregorian(date) {
  return new Intl.DateTimeFormat(undefined, { weekday: "short", day: "numeric", month: "long", year: "numeric" }).format(date);
}

export function formatShortDate(date) {
  return new Intl.DateTimeFormat(undefined, { day: "numeric", month: "short" }).format(date);
}

export function countdownText(date) {
  const difference = daysBetween(new Date(), date);
  if (difference < 0) return "Passed";
  if (difference === 0) return "Today";
  if (difference === 1) return "Tomorrow";
  return `${difference} days`;
}
