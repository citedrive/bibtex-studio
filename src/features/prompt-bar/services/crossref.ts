const CROSSREF_API_BASE = "https://api.crossref.org/works";

export type CrossrefResult = {
  id: string;
  doi: string;
  title: string;
  author: string;
  year: string;
  container: string;
  publisher: string;
  type: string;
  bibtex: string;
};

type CrossrefPerson = {
  given?: string;
  family?: string;
  name?: string;
};

type CrossrefWork = {
  DOI?: string;
  title?: string[];
  author?: CrossrefPerson[];
  editor?: CrossrefPerson[];
  issued?: { "date-parts"?: number[][] };
  "published-print"?: { "date-parts"?: number[][] };
  "published-online"?: { "date-parts"?: number[][] };
  publisher?: string;
  "container-title"?: string[];
  volume?: string;
  issue?: string;
  page?: string;
  type?: string;
  ISBN?: string[];
  ISSN?: string[];
  URL?: string;
};

function looksLikeDoi(query: string): boolean {
  return /(?:doi\.org\/)?10\.\d{4,9}\/\S+/i.test(query.trim());
}

function cleanDoi(query: string): string {
  return query.trim().replace(/^(https?:\/\/)?(dx\.)?doi\.org\//i, "");
}

function formatPerson(person: CrossrefPerson): string {
  if (person.family && person.given) return `${person.family}, ${person.given}`;
  return person.family || person.given || person.name || "";
}

function formatPeople(people?: CrossrefPerson[]): string {
  return (people ?? []).map(formatPerson).filter(Boolean).join(" and ");
}

function extractYear(work: CrossrefWork): string {
  const parts =
    work.issued?.["date-parts"]?.[0] ||
    work["published-print"]?.["date-parts"]?.[0] ||
    work["published-online"]?.["date-parts"]?.[0];
  return parts?.[0] ? String(parts[0]) : "";
}

function entryTypeFor(work: CrossrefWork): string {
  switch (work.type) {
    case "journal-article":
    case "article":
      return "article";
    case "book":
    case "monograph":
      return "book";
    case "book-chapter":
      return "incollection";
    case "proceedings-article":
      return "inproceedings";
    case "proceedings":
      return "proceedings";
    case "dissertation":
      return "phdthesis";
    case "report":
      return "techreport";
    case "dataset":
      return "dataset";
    default:
      return "misc";
  }
}

function citationKey(work: CrossrefWork): string {
  const author = work.author?.[0]?.family || work.editor?.[0]?.family || "ref";
  const year = extractYear(work) || "nd";
  const word = (work.title?.[0] || "work")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "")
    .slice(0, 12);
  return `${author.toLowerCase().replace(/[^a-z0-9]+/g, "")}${year}${word}` || "crossref";
}

function field(name: string, value?: string): string | null {
  const trimmed = value?.trim();
  return trimmed ? `  ${name} = {${trimmed}}` : null;
}

export function workToBibtex(work: CrossrefWork): string {
  const entryType = entryTypeFor(work);
  const fields = [
    field("author", formatPeople(work.author)),
    field("editor", formatPeople(work.editor)),
    field("title", work.title?.[0]),
    field(entryType === "article" ? "journal" : "booktitle", work["container-title"]?.[0]),
    field("year", extractYear(work)),
    field("volume", work.volume),
    field("number", work.issue),
    field("pages", work.page),
    field("publisher", work.publisher),
    field("doi", work.DOI),
    field("isbn", work.ISBN?.[0]),
    field("issn", work.ISSN?.[0]),
    field("url", work.URL),
  ].filter((line): line is string => Boolean(line));

  return `@${entryType}{${citationKey(work)},\n${fields.join(",\n")}\n}`;
}

function toResult(work: CrossrefWork, index: number): CrossrefResult {
  return {
    id: work.DOI || `crossref-${index}`,
    doi: work.DOI || "",
    title: work.title?.[0] || "Untitled",
    author: formatPeople(work.author).replace(/ and /g, ", ") || "Unknown author",
    year: extractYear(work),
    container: work["container-title"]?.[0] || "",
    publisher: work.publisher || "",
    type: entryTypeFor(work),
    bibtex: workToBibtex(work),
  };
}

async function readJson(response: Response): Promise<unknown> {
  if (!response.ok) {
    throw new Error(`Crossref returned ${response.status}`);
  }
  return response.json();
}

export async function searchCrossref(query: string): Promise<CrossrefResult[]> {
  const trimmed = query.trim();
  if (!trimmed) return [];

  if (looksLikeDoi(trimmed)) {
    const response = await fetch(`${CROSSREF_API_BASE}/${encodeURIComponent(cleanDoi(trimmed))}`, {
      headers: { Accept: "application/json" },
    });
    if (response.status === 404) return [];
    const payload = (await readJson(response)) as { message?: CrossrefWork };
    return payload.message ? [toResult(payload.message, 0)] : [];
  }

  const params = new URLSearchParams({
    query: trimmed,
    rows: "20",
    sort: "relevance",
    order: "desc",
  });
  const response = await fetch(`${CROSSREF_API_BASE}?${params.toString()}`, {
    headers: { Accept: "application/json" },
  });
  const payload = (await readJson(response)) as { message?: { items?: CrossrefWork[] } };
  return (payload.message?.items ?? []).map(toResult);
}
