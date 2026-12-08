import { LoggerService } from "@devora-code/sdk";
import { TimeEntryDTO, TimesheetRepository, type TimesDataDTO } from "@/infrastructure/timesheet";
import { dateLocal, normalizeTimeSpan } from "@/util/time";
import type { TimeEntry, TimesData } from "@devora-code/api/core";
import type { TimeEntryList, TimesheetRange } from "@devora-code/api/timesheet";
import { format, isSameMonth, isWithinInterval } from "date-fns";
import { singleton } from "tsyringe";
import { TimesheetRawValidator } from "./timesheet-raw.validator";
import type { Uri } from "vscode";

const LOG_CONTEXT = "Timesheet:Service:TimesheetService";

@singleton()
export class TimesheetService {
  constructor(
    private readonly repository: TimesheetRepository,
    private readonly logger: LoggerService,
    private readonly rawValidator: TimesheetRawValidator,
  ) {}

  // ========================================================================
  // Write Operations
  // ========================================================================

  /**
   * Erstelle eine manuelle Buchung (z.B. für Meetings).
   */
  async addEntry(issueKey: string, startAt: string, endAt: string): Promise<TimeEntry[]> {
    const entry: TimeEntry = {
      id: crypto.randomUUID(),
      issueKey,
      startAt,
      endAt,
    };

    const writeEntries = normalizeTimeSpan(entry);
    const written = await this.repository.write(writeEntries);

    this.logger.info("entryAdded", LOG_CONTEXT, { issueKey, startAt, endAt });

    return structuredClone(written);
  }

  /**
   * Schiebt einen aktiven Timer ein und spaltet das originale Entry auf.
   *
   * Beispiel: [source ────── ∞)  →  [source ─ start) [insert] [end ────── ∞)
   */
  async splitActiveTimer(toInsert: TimeEntry, source: TimeEntry): Promise<{ written: TimeEntryDTO[]; newActive: TimeEntryDTO }> {
    const { endAt: activeEndAt } = source;
    const { endAt: insertEndAt, startAt: insertStartAt } = toInsert;

    if (activeEndAt !== null) {
      this.logger.error("timerAlreadyClosed", LOG_CONTEXT, { issueKey: source.issueKey, startAt: source.startAt });
      throw new Error("[Timetracker]: Aktiver Timer wurde schon beendet.");
    }

    if (!insertEndAt) {
      this.logger.error("insertEntryMissingEnd", LOG_CONTEXT, { issueKey: toInsert.issueKey, startAt: insertStartAt });
      throw new Error("[Timetracker]: Eintrag konnte nicht dazwischen geschoben werden da das Ende Datum fehlt.");
    }

    const normalizedTimeSpan = normalizeTimeSpan(toInsert);
    const newEntries: TimeEntry[] = [
      { ...source, endAt: insertStartAt },
      ...normalizedTimeSpan,
      { issueKey: source.issueKey, startAt: insertEndAt, endAt: null },
    ];

    const written = await this.repository.write(newEntries);
    const newActive = written.slice(-1)[0]!;

    this.logger.info("timerSplit", LOG_CONTEXT, {
      issueKey: source.issueKey,
      insertStartAt,
      insertEndAt,
    });

    return {
      written,
      newActive,
    };
  }

  // ========================================================================
  // Query Operations
  // ========================================================================

  /** Alle Entries eines einzelnen Tages */
  async getDay(date: string): Promise<TimeEntryList> {
    const entries = await this.repository.getDay(date);
    return this.summarize(entries);
  }

  /** Entries eines Datumsbereichs (zurückfiltert offene Timer vom Vormonat) */
  async getRaw(startDate: string, endDate: string, path?: Uri): Promise<TimesDataDTO> {
    // Vormonat einbeziehen, da offene Tasks vom Vormonat noch nicht abgeschlossen sein können

    const months = await this.repository.getRange(startDate, endDate, path);
    const raw = Object.assign({}, ...months) as TimesDataDTO;
    const matches: TimesDataDTO = {};

    const rangeStart = format(startDate, "yyyy-MM-dd");
    const rangeEnd = format(endDate, "yyyy-MM-dd");

    for (const [date, entries] of Object.entries(raw)) {
      if (date < rangeStart || date > rangeEnd) {
        continue;
      }
      matches[date] = entries;
    }

    return matches;
  }

  /** Alle Entries eines Monats */
  async getMonth(month: string, path?: Uri): Promise<TimesData> {
    const monthData = await this.repository.getMonth(month, path);
    return monthData ?? {};
  }

  /** Alle Entries eines Datumsbereichs als flaches Array mit Aggregation */
  async getPeriod(startDate: string, endDate?: string, path?: Uri): Promise<TimeEntryList> {
    const entries: TimeEntry[] = [];
    for (const list of Object.values(await this.getRaw(startDate, endDate ?? dateLocal(), path))) {
      entries.push(...list);
    }

    return this.summarize(entries);
  }

  // ========================================================================
  // Sync Operations
  // ========================================================================

  /**
   * Synchronisiert rohe Timesheet-Daten in den lokalen Speicher.
   * Bestehende Daten in der gegebenen Range werden überschrieben,
   * Daten außerhalb der Range bleiben erhalten.
   */
  async syncFromRaw(raw: TimesData, range: TimesheetRange) {
    const filesToUpdate = isSameMonth(range.minDate, range.maxDate)
      ? [format(range.minDate, "yyyy-MM")]
      : [format(range.minDate, "yyyy-MM"), format(range.maxDate, "yyyy-MM")];

    // Validierung nur einmal
    const errors = this.rawValidator.validate(raw, range);
    if (errors !== null) {
      for (const [date, validationError] of Object.entries(errors)) {
        this.logger.error("validationFailed", LOG_CONTEXT, { date, message: validationError.message });
      }
      throw new Error(`Synchronisation ist fehl geschlagen`);
    }

    await Promise.all(filesToUpdate.map(async (file) => {
      const existingFileData = (await this.repository.getMonth(file)) ?? {};

      // 1. Bestehende Daten außerhalb der Range behalten
      const filteredExisting: TimesData = {};
      for (const [dateStr, entries] of Object.entries(existingFileData)) {
        if (!isWithinInterval(dateStr, { start: range.minDate, end: range.maxDate })) {
          filteredExisting[dateStr] = entries;
        }
      }

      // 2. Neue Daten mit gefilterten Bestandsdaten mergen
      const mergedData: TimesData = {
        ...filteredExisting,
        ...raw,
      };

      // 3. Ergebnis schreiben
      await this.repository.writeFile(file, mergedData);
    }));

    this.logger.info("syncCompleted", LOG_CONTEXT, {
      from: format(range.minDate, "yyyy-MM-dd"),
      to: format(range.maxDate, "yyyy-MM-dd"),
      files: filesToUpdate,
    });
  }

  // ========================================================================
  // Private Helpers
  // ========================================================================

  private calcDuration(startAt: string, endAt: string | null = null): number {
    const startTime = new Date(startAt).getTime();
    const endTime = new Date(endAt ?? new Date()).getTime();
    return Math.floor((endTime - startTime) / 1000);
  }

  private summarize(entries: TimeEntry[]): TimeEntryList {
    return {
      entries,
      count: entries.length,
      totalSeconds: entries.reduce((sum, e) => sum + this.calcDuration(e.startAt, e.endAt), 0),
    };
  }
}
