import type { Command } from "../../core";

/** Month-Sheet für einen bestimmten Monat (yyyy-MM) */
export interface GetMonthPayload {
  month: string;
  path?: string;
}

export type GetMonthCommand = Command<"timesheet:get-month", GetMonthPayload>;
