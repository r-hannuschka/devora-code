import { LoggerService } from "@/infrastructure/logger";
import type { TimeEntry, TimesData } from "@devora-code/api/core";
import type { GetMonthCommand } from "@devora-code/api/timesheet";
import { RegisterCommand, type CommandHandler } from "@devora-code/sdk";
import { container } from "tsyringe";
import { Uri, workspace } from "vscode";
import { TimesheetService } from "../service/timesheet.service";

const LOG_CONTEXT = "Timesheet:Command:GetMonthHandler";

@RegisterCommand("timesheet:get-month")
export class GetMonthHandler implements CommandHandler<Record<string, TimeEntry[]>> {
  private readonly logger = container.resolve(LoggerService);

  constructor(private command: GetMonthCommand) {}

  async execute(): Promise<TimesData> {
    const service = container.resolve(TimesheetService);
    const { path } = this.command.payload;

    this.logger.debug("executing: month={month}, path={path}", LOG_CONTEXT);
    const pathUri = path ? Uri.parse(path) : null;

    if (pathUri) {
      try {
        await workspace.fs.stat(pathUri);
      } catch {
        this.logger.error("pathDoesNotExist: {path}", LOG_CONTEXT);
        throw new Error(`Pfad existiert nicht: ${path}`);
      }
    }

    const result = service.getMonth(this.command.payload.month, pathUri ?? undefined);
    this.logger.debug("completed: {count} entries", LOG_CONTEXT);

    return result;
  }
}
