export type HostOs = "windows" | "macos" | "linux" | "unknown";

export function detectHostOs(
  userAgent = typeof navigator === "undefined" ? "" : navigator.userAgent,
  platform = typeof navigator === "undefined" ? "" : navigator.platform,
): HostOs {
  if (/Win/i.test(platform) || /Windows/i.test(userAgent)) return "windows";
  if (/Mac/i.test(platform) || /Mac OS/i.test(userAgent)) return "macos";
  if (/Linux/i.test(platform) || /Linux/i.test(userAgent)) return "linux";
  return "unknown";
}

export function isBrowserPreviewPath(path: string): boolean {
  return path.startsWith("browser://");
}

export function nativeBibliographyPath(projectPath: string, os: HostOs): string {
  const trimmed = projectPath.replace(/[\\/]+$/, "");
  if (os === "windows") {
    return `${trimmed.replace(/\//g, "\\")}\\library.bib`;
  }
  return `${trimmed.replace(/\\/g, "/")}/library.bib`;
}

export function yamlBibliographySnippet(nativePath: string): string {
  const posix = nativePath.replace(/\\/g, "/");
  return `bibliography: "${posix.replace(/"/g, '\\"')}"`;
}

export function osLabel(os: HostOs): string {
  if (os === "windows") return "Windows";
  if (os === "macos") return "macOS";
  if (os === "linux") return "Linux";
  return "this computer";
}
