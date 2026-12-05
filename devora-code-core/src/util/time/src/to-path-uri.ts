import { Uri } from "vscode";

/**
 * Konvertiert einen String-Pfad in eine URI.
 *
 * Unterscheidet zwischen:
 * - file://-URIs → Uri.parse()
 * - absolute Pfade (/Users/…) → Uri.parse()
 * - relative Pfade (C:/Users/…) → Uri.file()
 */
export function toPathUri(path: string): Uri | undefined {
  if (path.startsWith('file://') || path.startsWith('/')) {
    return Uri.parse(path);
  }
  return Uri.file(path);
}
