import type { Command } from "../../core";

/** Payload: Start-/Enddatum für Timesheet-Abfrage */
export interface GetTimesheetPayload {
  startDate: string;
  endDate?: string | undefined;
  path?: string;
}

/** Timesheet für eine Range abfragen – Antwort ist TimeEntryList */
export type GetTimesheetCommand = Command<"timesheet:get-timesheet", GetTimesheetPayload>;
