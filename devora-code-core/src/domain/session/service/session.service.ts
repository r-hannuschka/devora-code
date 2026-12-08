import { EXTENSION_CONTEXT_TOKEN } from "@/core/constants";
import { SettingsService } from "@/infrastructure/settings";
import { TimesheetRepository, type TimeEntryDTO } from "@/infrastructure/timesheet";
import { normalizeTimeSpan, nowLocal } from "@/util/time";
import type { TimeEntry } from "@devora-code/api/core";
import type { ActiveSession } from "@devora-code/api/session";
import { LoggerService } from "@devora-code/sdk";
import { format } from "date-fns";
import { container, inject, singleton } from "tsyringe";
import { ExtensionContext } from "vscode";

const LOG_CONTEXT = "Session:Service:SessionService";

@singleton()
export class SessionService {
  private readonly logger = container.resolve(LoggerService);
  private readonly storageKeyPrefix = "active-session";

  constructor(
    private readonly timesheetRepository: TimesheetRepository,
    private readonly settings: SettingsService,
    @inject(EXTENSION_CONTEXT_TOKEN) private readonly context: ExtensionContext,
  ) {}

  private get storageKey(): string {
    const projectName = this.settings.get("projectName");
    return projectName ? `${this.storageKeyPrefix}:${projectName}` : this.storageKeyPrefix;
  }

  private get activeSession(): ActiveSession | null {
    return this.context.globalState.get<ActiveSession>(this.storageKey) ?? null;
  }

  // ========================================================================
  // Timer Control
  // ========================================================================

  async start(issueKey: string): Promise<ActiveSession> {
    if (this.activeSession && !this.activeSession.paused) {
      this.logger.warn("activeSessionStoppedForNewStart", LOG_CONTEXT, {
        issueKey,
        previousIssueKey: this.activeSession.entry.issueKey,
      });
      await this.stopTracking();
    }

    const rawEntry: TimeEntry = {
      issueKey,
      startAt: nowLocal(),
      endAt: null,
    };

    const [entryDto] = await this.timesheetRepository.write([rawEntry]);
    if (!entryDto) {
      this.logger.error("entryWriteFailed", LOG_CONTEXT, { issueKey });
      throw new Error("Der Eintrag konnte nicht im Repository erstellt werden.");
    }

    const activeSession: ActiveSession = { paused: false, entry: entryDto };

    await this.context.globalState.update(this.storageKey, activeSession);
    this.logger.info("timerStarted", LOG_CONTEXT, { issueKey, entryId: entryDto.id, storageKey: this.storageKey });
    return structuredClone(activeSession);
  }

  /**
   * Setzt den aktiven Timer auf einen neuen Eintrag.
   *
   * @param stopActiveSession — ob der bestehende Timer im Repository beendet werden soll.
   *                            Standard: true (sicher — beendet den alten Timer im Repository,
   *                            bevor der neue gesetzt wird).
   *                            false — setzt nur den globalState ohne Repository-Write. Der Aufrufer
   *                            muss selbst garantieren, dass der alte Timer im Repository korrekt
   *                            aufgeteilt oder beendet wurde (z.B. nach splitActiveTimer).
   *
   * @example
   * // Normales Umschalten: alten Timer stoppen, neuen setzen
   * await sessionService.setActiveSession(newEntry);  // stopActiveSession = true
   *
   * @example
   * // Nach SPLIT: Timer wurde bereits im Repository aufgeteilt,
   * // nur globalState muss aktualisiert werden
   * await sessionService.setActiveSession(newActive, false);
   */
  async setActiveSession(active: TimeEntryDTO, stopActiveSession = true): Promise<void> {
    if (stopActiveSession && this.activeSession) {
      await this.stopTracking();
    }
    await this.context.globalState.update(this.storageKey, { paused: false, entry: active });
    this.logger.info("activeSessionSet", LOG_CONTEXT, {
      issueKey: active.issueKey,
      entryId: active.id,
      stopActiveSession,
      storageKey: this.storageKey,
    });
  }

  async resumeSession(): Promise<ActiveSession | null> {
    if (this.activeSession?.paused) {
      this.logger.info("resumedSession", LOG_CONTEXT, {
        issueKey: this.activeSession.entry.issueKey,
        storageKey: this.storageKey,
      });
      return this.start(this.activeSession.entry.issueKey);
    }
    this.logger.debug("noPausedSessionToResume", LOG_CONTEXT, { storageKey: this.storageKey });
    return null;
  }

  async pauseActiveSession(): Promise<ActiveSession | null> {
    if (this.activeSession) {
      const writeEntries = normalizeTimeSpan({ ...this.activeSession.entry, endAt: nowLocal() });
      await this.timesheetRepository.write(writeEntries);

      await this.context.globalState.update(this.storageKey, { ...this.activeSession, paused: true });
      this.logger.info("timerPaused", LOG_CONTEXT, {
        issueKey: this.activeSession.entry.issueKey,
        entryId: this.activeSession.entry.id,
        storageKey: this.storageKey,
      });
      return this.activeSession;
    }
    this.logger.debug("noActiveSessionToPause", LOG_CONTEXT, { storageKey: this.storageKey });
    return null;
  }

  /**
   * Stoppt den aktuellen Timer.
   */
  async stopTracking(): Promise<TimeEntryDTO[] | null> {
    if (!this.activeSession) {
      this.logger.debug("noActiveSessionToStop", LOG_CONTEXT, { storageKey: this.storageKey });
      return null;
    }

    // Zeit-Entry beenden – die ID ist bereits im globalState, kein Query nötig
    const writeEntries = normalizeTimeSpan({ ...this.activeSession.entry, endAt: nowLocal() });
    await this.timesheetRepository.write(writeEntries);

    await this.context.globalState.update(this.storageKey, undefined);
    this.logger.info("timerStopped", LOG_CONTEXT, {
      issueKey: this.activeSession.entry.issueKey,
      entryId: this.activeSession.entry.id,
      storageKey: this.storageKey,
    });
    return writeEntries as TimeEntryDTO[];
  }

  // ========================================================================
  // Session Reset
  // ========================================================================

  /**
   * Setzt die Session komplett zurück: aktiven Timer stoppen und globalState leeren.
   * Für den Fall dass rumgefummelt wurde und der Timer hängen bleibt.
   */
  async resetSession(): Promise<boolean> {
    if (this.activeSession) {
      // Zeit-Entry im Repo beenden
      const writeEntries = normalizeTimeSpan({ ...this.activeSession.entry, endAt: nowLocal() });
      await this.timesheetRepository.write(writeEntries);
      this.logger.info("sessionReset", LOG_CONTEXT, {
        issueKey: this.activeSession.entry.issueKey,
        entryId: this.activeSession.entry.id,
        storageKey: this.storageKey,
      });
    } else {
      this.logger.debug("sessionResetWithoutActiveTimer", LOG_CONTEXT, { storageKey: this.storageKey });
    }
    await this.context.globalState.update(this.storageKey, undefined);
    return true;
  }

  // ========================================================================
  // State Helpers
  // ========================================================================
  getActiveTimer(): ActiveSession | null {
    return this.activeSession;
  }

  // ========================================================================
  // Sync with Repository
  // ========================================================================

  /**
   * Vergleicht den Timer aus globalState mit dem Repository.
   * Wenn der Timer im FS bereits beendet wurde (Sanitizer), wird der Session-State zurückgesetzt.
   * Muss aufgerufen werden wenn externe Änderungen am FS möglich sind (z.B. nach VSCode-Startup).
   */
  async syncWithRepository(): Promise<void> {
    const active = this.activeSession;
    if (!active?.entry) {
      this.logger.debug("noActiveSessionToSync", LOG_CONTEXT, { storageKey: this.storageKey });
      return;
    }

    // Prüfen ob der Timer im FS noch existiert und offen ist
    const day = format(active.entry.startAt, 'yyyy-MM-dd');
    const entries = await this.timesheetRepository.getDay(day);
    const entryInFs = entries.find((e) => e.id === active.entry?.id);

    // Wenn Eintrag nicht gefunden oder bereits im FS beendet → Session resetten
    if (!entryInFs || entryInFs.endAt !== null) {
      this.logger.warn("syncEntryMismatchInRepository", LOG_CONTEXT, {
        issueKey: active.entry.issueKey,
        entryId: active.entry.id,
        day,
        entryInFs: entryInFs ? "foundClosed" : "notFound",
      });
      await this.resetSession();
      return;
    }

    this.setActiveSession(entryInFs, false);
  }
}
