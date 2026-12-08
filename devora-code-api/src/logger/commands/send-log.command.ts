import type { Command } from "../../core";

/** Log-Eintrag an Core-Logger senden */
export interface LogPayload {
  level: "debug" | "info" | "warn" | "error";
  /** actionCode (camelCase, ohne Platzhalter) — variable Daten kommen in meta */
  message: string;
  context?: string;
  /** Strukturierte Zusatzdaten, werden als JSON-Struktur mitgeloggt */
  meta?: Record<string, unknown>;
}

export type SendLogCommand = Command<"logger:send-log", LogPayload>;
