const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

function formatSingle(datePart: string): string {
  // Ignore time component if present
  const [dateOnly] = datePart.split("T");
  const parts = dateOnly.split("-");

  // YYYY
  if (parts.length === 1) {
    const year = parts[0];
    return year;
  }

  // YYYY-MM
  if (parts.length === 2) {
    const [year, month] = parts;
    const monthIdx = Math.max(1, Math.min(12, parseInt(month, 10))) - 1;
    const monthName = MONTHS[monthIdx] ?? month;
    return `${monthName} ${year}`;
  }

  // YYYY-MM-DD
  const [year, month, day] = parts;
  const monthIdx = Math.max(1, Math.min(12, parseInt(month, 10))) - 1;
  const monthName = MONTHS[monthIdx] ?? month;
  const dayNum = String(parseInt(day, 10));
  return `${dayNum} ${monthName} ${year}`;
}

export function formatBiblatexDate(year?: string | null, date?: string | null): string {
  // Backward compatibility: prefer explicit year when present
  if (year && year.trim().length > 0) return year.trim();
  if (!date || date.trim().length === 0) return "No date";

  const raw = date.trim();

  // Support open-ended ranges
  // Common BibLaTeX uses "/" as the range separator, but we also defensively
  // handle a trailing dash variant (e.g., "1997-")
  if (raw.endsWith("/") || raw.endsWith("-")) {
    const start = raw.slice(0, -1);
    if (start) {
      return `${formatSingle(start)}–…`;
    }
  }

  // Ranges with "/": start/end
  if (raw.includes("/")) {
    const [start, end] = raw.split("/");
    if (start && end) {
      return `${formatSingle(start)}–${formatSingle(end)}`;
    }
    if (start && !end) {
      return `${formatSingle(start)}–…`;
    }
    if (!start && end) {
      // Rare, but handle gracefully
      return `…–${formatSingle(end)}`;
    }
  }

  // Single date (YYYY | YYYY-MM | YYYY-MM-DD[ Ttime])
  return formatSingle(raw);
}

export function extractYearFromBiblatex(year?: string | null, date?: string | null): string | null {
  if (year && year.trim().length > 0) return year.trim();
  if (!date) return null;
  const [dateOnly] = date.split("T");
  // Prefer start of range if delimited by '/'
  const startRange = (dateOnly.split("/")[0] || dateOnly).trim();
  // Prefer the first token before '-' (ASCII hyphen) for structured forms like YYYY-MM-DD or YYYY-YYYY
  const firstToken = startRange.split("-")[0];
  if (/^\d{4}$/.test(firstToken)) return firstToken;
  // If not structured, try to find any 4-digit year in the string (handles textual forms and en dashes)
  const yearMatch = dateOnly.match(/\b(\d{4})\b/);
  if (yearMatch) return yearMatch[1];
  return null;
}

export function formatBiblatexYear(year?: string | null, date?: string | null): string {
  const y = extractYearFromBiblatex(year, date);
  return y ?? "No date";
}


