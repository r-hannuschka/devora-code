import { singleton } from "tsyringe";
import { Uri, workspace } from "vscode";
import { AsyncQueue } from "../../util/src/async-queue";

/**
 * Strukturierte Log-Einträge: eine JSON-Line pro Eintrag,
 * Append-Only in `.devora-code/devora-code.log` via workspace.fs.
 *
 * Message-Konvention: actionCode (camelCase, ohne `{}`-Platzhalter).
 * Variable Daten kommen als `meta` (3. Parameter) und werden als JSON-Struktur
 * mit geschrieben — niemals in den Message-String interpolieren.
 */
export type LogMeta = Record<string, unknown>;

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

    const logLine = `${JSON.stringify(entry)}\n`;
    this.queue.enqueue(async () => {
      try {
        const logUri = this.logUri;
        let existing = "";
        try {
          const buf = await workspace.fs.readFile(logUri);
          existing = decoder.decode(buf);
        } catch {
          // Datei existiert noch nicht – OK
        }

        await workspace.fs.writeFile(logUri, encoder.encode(existing + logLine));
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
   * Base-Path für die Log-Datei:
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

const encoder = new TextEncoder();
const decoder = new TextDecoder();
