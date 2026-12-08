import { LoggerService } from "@devora-code/sdk";
import { TimesheetRepository } from "@/infrastructure/timesheet";
import { nowLocal } from "@/util/time";
import type { TimeEntry, TimesData } from "@devora-code/api/core";
import { endOfDay, format, isSameDay } from "date-fns";
import { basename } from "path";
import { singleton } from "tsyringe";
import type { Uri } from "vscode";
import { workspace } from "vscode";

const LOG_CONTEXT = "Timesheet:Service:TimesheetSanitizerService";

@singleton()
export class TimesheetSanitizerService {
  private readonly decoder = new TextDecoder();

  constructor(
    private readonly timesheetRepository: TimesheetRepository,
    private readonly loggerService: LoggerService,
  ) {}

  // --- Close Open Timers ---

  async closeOpenTimers() {
    const fileList = await this.timesheetRepository.list();
    const total = fileList.length;
    const BATCH_SIZE = 10;

    let processedCount = 0;
    let sanitizedCount = 0;

    const processed: PromiseSettledResult<void>[] = [];
    while (processedCount < total) {
      const batch = fileList.slice(processedCount, processedCount + BATCH_SIZE);
      processedCount += batch.length;

      const results = await Promise.allSettled(
        batch.map(async (file) => {
          const sanitized = await this.sanitizeOpenSessions(file);
          if (sanitized) sanitizedCount++;
        }),
      );
      processed.push(...results);
    }

    // --- Error Report ---

    const errors = processed.filter((item) => item.status === "rejected").map((item) => item.reason);

    if (errors.length > 0) {
      this.loggerService.error(
        "sanitizeOpenSessionsFailed",
        LOG_CONTEXT,
        { files: total, errors: errors.map((reason) => (reason instanceof Error ? reason.message : String(reason))) },
      );
    } else {
      this.loggerService.info("closeOpenTimersCompleted", LOG_CONTEXT, { files: total, sanitized: sanitizedCount });
    }
  }

  // --- Sanitize Open Sessions ---

  private async sanitizeOpenSessions(file: Uri): Promise<boolean> {
    const raw = await workspace.fs.readFile(file);
    const text = this.decoder.decode(raw);

    const timesData = JSON.parse(text) as TimesData;
    const sanitizedTimesData: TimesData = {};

    let isSanitized = false;

    for (const [day, entries] of Object.entries(timesData)) {
      const sanitizedEntries: TimeEntry[] = [];

      for (const entry of [...entries].reverse()) {
        if (entry.endAt !== null) {
          sanitizedEntries.unshift(entry);
          continue;
        }

        isSanitized = true;
        const lastWritten = sanitizedEntries.at(0);
        let endAt = lastWritten?.startAt ?? null;

        if (!endAt && !isSameDay(entry.startAt, nowLocal())) {
          endAt = format(endOfDay(entry.startAt), "yyyy-MM-dd'T'HH:mm:ss");
        }
        sanitizedEntries.unshift({ ...entry, endAt });
      }
      sanitizedTimesData[day] = sanitizedEntries;
    }

    if (isSanitized) {
      this.loggerService.info("openTimersClosed", LOG_CONTEXT, { file: file.fsPath });
      await this.timesheetRepository.writeFile(basename(file.fsPath, ".json"), sanitizedTimesData);
      return true;
    }

    return false;
  }
}
