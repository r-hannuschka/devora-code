import "reflect-metadata";

import { EXTENSION_CONTEXT_TOKEN } from "@/core/constants";
import { CommandRouter } from "@/domain/routing";
import type { TimesheetSyncFromRawCommand } from "@/domain/timesheet/commands";
import { WebviewModule } from "@/domain/webview";
import { container } from "tsyringe";
import * as vscode from "vscode";

// module importieren, muessen wir tun damit sie im bundle sind
import type { TimesheetCreateBackupCommand } from "@devora-code/api/timesheet";
import "./app.module";
import { TimesheetDocumentValidatorService } from "./domain/timesheet";
import { TimesheetBackupService } from "./domain/timesheet/service/timesheet-backup.service";
import { ProjectRegistrationHandler } from "./presentation/project-registration-handler";
import { TimesheetRestoreBackupUiHandler } from "./presentation/timesheet-restore-backup.handler";
import { SettingsService } from "./infrastructure/settings";

export async function activate(context: vscode.ExtensionContext) {
  // 1. Check: Ist dieses Projekt überhaupt für devora-code konfiguriert?
  const settingsService = container.resolve(SettingsService);
  const isDevoraProject = Boolean(settingsService.get("projectName"));

  if (!isDevoraProject) {
    return;
  }

  container.registerInstance(EXTENSION_CONTEXT_TOKEN, context);

  const commandRouter = container.resolve(CommandRouter);

  // --- Create backup at startup (before anything else)
  const backupService = container.resolve(TimesheetBackupService);
  await backupService.createBackup();

  // --- Enable Validation
  const timesheetDocumentValidationService = container.resolve(TimesheetDocumentValidatorService);
  timesheetDocumentValidationService.initialize();

  // --- Register Project handler
  const projectRegistrationHandler = container.resolve(ProjectRegistrationHandler);
  await projectRegistrationHandler.initialize();
  context.subscriptions.push(projectRegistrationHandler);

  // --- Register Command Listeners
  const webviewDisposable = [
    // --- open devora code dashboard
    vscode.commands.registerCommand("devora-code.openWebview", () => {
      container.resolve(WebviewModule).openDashboard();
    }),

    // --- sync open file with timesheet data storage
    vscode.commands.registerCommand("devora-code.timesheet-sync-raw", () => {
      const command: TimesheetSyncFromRawCommand = {
        id: crypto.randomUUID(),
        type: "timesheet:sync-from-raw",
      };
      commandRouter.execute(command);
    }),

    // --- create full backup
    vscode.commands.registerCommand("devora-code.create-backup", () => {
      const command: TimesheetCreateBackupCommand = {
        id: crypto.randomUUID(),
        type: "timesheet:create-backup",
      };
      commandRouter.execute(command);
    }),

    // --- restore backup
    vscode.commands.registerCommand("devora-code.restore-backup", () => {
      container.resolve(TimesheetRestoreBackupUiHandler).selectBackup();
    }),

    // --- close open timers
    vscode.commands.registerCommand("devora-code.close-open-timers", () => {
      commandRouter.execute({ id: crypto.randomUUID(), type: "timesheet:sanitize-sessions" });
    }),

    // --- update project registry
    vscode.commands.registerCommand("devora-code.project-update", () => {
      commandRouter.execute({ id: crypto.randomUUID(), type: "project:update" });
    }),

    // --- we have to otherwise we get an error
    vscode.commands.registerCommand("devora-code.activated", () => void 0),
  ];
  context.subscriptions.push(...webviewDisposable);

  // --- Close Open Timers on Startup
  commandRouter.execute({ id: crypto.randomUUID(), type: "timesheet:sanitize-sessions" });

  // --- notify satellits we are up and running
  vscode.commands.executeCommand("devora-code.activated");
}

export function deactivate(): void {
  container.clearInstances();

  // deactivate satellites
}
