import { InjectionToken } from '@angular/core';

/** Strukturierte Zusatzdaten, werden als JSON-Struktur mitgeloggt */
export type LogMeta = Record<string, unknown>;

/**
 * Logger Interface für den Webview.
 * Definiert das Contract, die konkrete Implementierung (LoggerVsCode)
 * nutzt dann VsCodeBridge für die Kommunikation mit dem Extension-Host.
 *
 * Message-Konvention: actionCode (camelCase, ohne Platzhalter).
 * Variable Daten kommen als `meta` und werden als JSON-Struktur mitgeloggt —
 * niemals in den Message-String interpolieren.
 */
export interface LoggerApi {
  debug(message: string, context?: string, meta?: LogMeta): void;
  info(message: string, context?: string, meta?: LogMeta): void;
  warn(message: string, context?: string, meta?: LogMeta): void;
  error(message: string, context?: string, meta?: LogMeta): void;
}

export const LoggerApi = new InjectionToken<LoggerApi>('Logger API Service');
