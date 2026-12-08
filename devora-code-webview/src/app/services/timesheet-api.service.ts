import type { TimesheetApi } from '@/core/api';
import { inject } from '@angular/core';
import type { TimeEntry, TimesData } from '@devora-code/api/core';
import type {
  GetMonthCommand,
  GetPeriodCommand,
  GetTimesheetCommand,
  TimeEntryList,
  TimesheetAddEntryCommand,
  TimesheetAddEntryPayload,
  TimesheetOpenCommand,
  TimesheetOpenPayload,
} from '@devora-code/api/timesheet';
import type { Observable } from 'rxjs';
import { VsCodeBridge } from './vscode-bridge';

/** TimesheetApi Implementierung — ruft VS Code Core Commands auf */
export class TimesheetApiService implements TimesheetApi {

  private readonly vscode = inject(VsCodeBridge);

  addEntry(payload: TimesheetAddEntryPayload): Observable<TimeEntry[]> {
    return this.vscode.request<TimeEntry[]>({
      id: crypto.randomUUID(),
      type: 'timesheet:add-entry',
      payload,
    } as TimesheetAddEntryCommand);
  }

  getPeriod(startDate: string, endDate?: string, path?: string): Observable<TimeEntryList> {
    return this.vscode.request<TimeEntryList>({
      id: crypto.randomUUID(),
      type: 'timesheet:get-period',
      payload: { endDate, startDate, path },
    } as GetPeriodCommand);
  }

  getTimesheet(startDate: string, endDate?: string, path?: string): Observable<TimeEntryList> {
    return this.vscode.request<TimeEntryList>({
      id: crypto.randomUUID(),
      type: 'timesheet:get-timesheet',
      payload: { endDate, startDate, path },
    } as GetTimesheetCommand);
  }

  getMonth(month: string, path?: string): Observable<TimesData> {
    return this.vscode.request<TimesData>({
      id: crypto.randomUUID(),
      type: 'timesheet:get-month',
      payload: { month, path },
    } as GetMonthCommand);
  }

  openTimesheet(payload: TimesheetOpenPayload): void {
    this.vscode.request<Record<string, TimeEntry[]>>({
      id: crypto.randomUUID(),
      type: 'timesheet:open',
      payload,
    } as TimesheetOpenCommand);
  }
}
