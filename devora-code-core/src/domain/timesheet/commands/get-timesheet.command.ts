import { RegisterCommand, type CommandHandler } from "@devora-code/sdk";
import type { GetTimesheetCommand, TimeEntryList } from "@devora-code/api/timesheet";
import { container } from "tsyringe";
import { Uri, workspace } from "vscode";
import { LoggerService } from "@devora-code/sdk";
import { TimesheetService } from "../service/timesheet.service";

const LOG_CONTEXT = "Timesheet:Command:GetTimesheetHandler";

@RegisterCommand("timesheet:get-timesheet")
export class GetTimesheetHandler implements CommandHandler<TimeEntryList> {

  private readonly logger = container.resolve(LoggerService);

  constructor(private command: GetTimesheetCommand) {}

  async execute(): Promise<TimeEntryList> {
    const service = container.resolve(TimesheetService);
    const { payload } = this.command;
    const { startDate, endDate, path } = payload;

    this.logger.debug("timesheetFetchStarted", LOG_CONTEXT, { startDate, endDate, path });

    const pathUri = path ? Uri.parse(path) : undefined;

    if (pathUri) {
      try {
        await workspace.fs.stat(pathUri);
      }
      catch {
        this.logger.error("pathDoesNotExist", LOG_CONTEXT, { path });
        throw new Error(`Pfad existiert nicht: ${path}`);
      }
    }

    const result = await service.getPeriod(startDate, endDate, pathUri);

    this.logger.debug("timesheetFetchCompleted", LOG_CONTEXT, { startDate, endDate, entryCount: result.count });

    return result;
  }
}
