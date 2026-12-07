import { AsyncQueue } from "@devora-code/sdk";
import { singleton } from "tsyringe";
import { appendFileSync, mkdirSync } from "node:fs";
import { dirname } from "node:path";
import { Uri, workspace } from "vscode";

/**
 * Swapbare Dateisystem-Operationen für Tests (In-Memory-FS).
 * Produktion nutzt node:fs; Tests überschreiben via setFsOperations.
 */
export interface FsOperations {
  appendFileSync(path: string, data: string, encoding: string): void;
  mkdirSync(path: string, options: { recursive: boolean }): void;
}

let fsOperations: FsOperations = { appendFileSync, mkdirSync };

export function setFsOperations(ops: Partial<FsOperations> | null): void {
  fsOperations = ops === null ? { appendFileSync, mkdirSync } : { ...fsOperations, ...ops };
}

/**
 * Strukturierte Log-Einträge: eine JSON-Line pro Eintrag,
 * Append-Only in `.devora-code/devora-code.log`.
 *
 * Message-Konvention: actionCode (camelCase, ohne `{}`-Platzhalter).
 * Variable Daten kommen als `meta` (3. Parameter) und werden als JSON-Struktur
 * mit geschrieben — niemals in den Message-String interpolieren.
 * Einzelwerte können direkt übergeben werden (meta: string), alles andere
 * als ein Bundle ({ key: value }).
 */
export type LogMeta = object;

interface LogLine {
  timestamp: string;
  level: string;
  message: string;
  context?: string;
  meta?: LogMeta;
}

@singleton()
export class LoggerService {
  private static readonly LOG_FILE = "devora-code.log";
  private readonly queue: AsyncQueue = new AsyncQueue();

  log(level: string, message: string, context?: string, meta?: LogMeta): void {
    const entry: LogLine = {
      timestamp: new Date().toISOString(),
      level,
      message: context ? `[${context}] ${message}` : message,
    };
    if (meta !== undefined && !(typeof meta === "object" && Object.keys(meta).length === 0)) {
      entry.meta = meta;
    }

    const logLine = JSON.stringify(entry);
    this.queue.enqueue(async () => {
      try {
        const logUri = this.logUri;
        const dir = dirname(logUri.fsPath);
        fsOperations.mkdirSync(dir, { recursive: true });
        fsOperations.appendFileSync(logUri.fsPath, `${logLine}\n`, "utf8");
      } catch {
        // Logging darf den Aufrufer niemals fehlschlagen lassen
      }
    });
  }

  debug(message: string, context?: string, meta?: LogMeta): void {
    this.log("debug", message, context, meta);
  }

  info(message: string, context?: string, meta?: LogMeta): void {
    this.log("info", message, context, meta);
  }

  warn(message: string, context?: string, meta?: LogMeta): void {
    this.log("warn", message, context, meta);
  }

  error(message: string, context?: string, meta?: LogMeta): void {
    this.log("error", message, context, meta);
  }

  /**
   * Base-Path für die Log-Datei.
   * - In Tests: Umgebungsvariable `LOG_FILE_PATH` (z.B. `/storage/booking-data`)
   * - In Produktion: `workspace.workspaceFolders[0]?.uri`
   */
  private get logUri(): Uri {
    const logPath = process.env.LOG_FILE_PATH;
    if (logPath) {
      return Uri.joinPath(Uri.parse(logPath), LoggerService.LOG_FILE);
    }

    const baseFolder = workspace.workspaceFolders?.[0]?.uri ?? Uri.parse("file:///dev/null");
    return Uri.joinPath(baseFolder, ".devora-code", LoggerService.LOG_FILE);
  }
}