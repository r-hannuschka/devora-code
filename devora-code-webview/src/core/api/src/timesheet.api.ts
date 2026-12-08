import { InjectionToken } from '@angular/core';
import type { TimeEntry, TimesData } from '@devora-code/api/core';
import type {
  TimeEntryList,
  TimesheetAddEntryPayload,
  TimesheetOpenPayload,
} from '@devora-code/api/timesheet';
import type { Observable } from 'rxjs';

/** Data CRUD API — Einträge erstellen, lesen, Perioden/Monate */
export interface TimesheetApi {
  openTimesheet(payload: TimesheetOpenPayload): unknown;
  addEntry(payload: TimesheetAddEntryPayload): Observable<TimeEntry[]>;
  getPeriod(startDate: string, endDate?: string, path?: string): Observable<TimeEntryList>;
  getTimesheet(startDate: string, endDate?: string, path?: string): Observable<TimeEntryList>;
  getMonth(month: string, path?: string): Observable<TimesData>;
}

export const TimesheetApi = new InjectionToken<TimesheetApi>('Timesheet API');
