import { TimesheetBackupRepository, TimesheetRepository } from "@/infrastructure/timesheet";
import { LoggerService } from "@devora-code/sdk";
import AdmZip from "adm-zip";
import { format, isMatch } from "date-fns";
import { basename, dirname, relative } from "path";
import { singleton } from "tsyringe";
import { Uri, workspace } from "vscode";

const LOG_CONTEXT = "Timesheet:Service:TimesheetBackupService";

@singleton()
export class TimesheetBackupService {
  constructor(
    private readonly timesheetRepository: TimesheetRepository,
    private readonly timesheetBackupRepository: TimesheetBackupRepository,
    private readonly loggerService: LoggerService,
  ) {}

  // --- list all existing backups
  async list(): Promise<[string, string][]> {
    const entries = await this.timesheetBackupRepository.list();
    const filtered = entries.filter((uri) => uri.fsPath.endsWith('.zip'))
    return filtered.map(({ fsPath }) => [fsPath, basename(fsPath)]);
  }

  // --- remove 1 backup file
  delete() {}

  // --- create backup from all files
  async createBackup() {
    const storageBasePath = this.timesheetRepository.getStorageUri().fsPath;
    const timesheetEntries = await this.timesheetRepository.list();

    if (timesheetEntries.length === 0) {
      this.loggerService.warn("backupSkippedNoFiles", LOG_CONTEXT);
      return;
    }

    const zip = new AdmZip();
    for (const entry of timesheetEntries) {
      const relativePath = relative(storageBasePath, entry.fsPath);
      const zipFolder = dirname(relativePath);
      zip.addLocalFile(entry.fsPath, zipFolder === "." ? "" : zipFolder);
    }

    const buffer = zip.toBuffer();
    const fileName = `${format(Date.now(), "yyyy-MM-dd'T'HH-mm-ss")}.timesheet-backup.zip`;

    await this.timesheetBackupRepository.write(fileName, buffer);

    this.loggerService.info("backupCreated", LOG_CONTEXT, { fileName, fileCount: timesheetEntries.length });

    // --- Cleanup: nur die letzten 10 Backups behalten
    await this.cleanupOldBackups();
  }

  async restore(file: string) {
    const buffer = await this.timesheetBackupRepository.read(file);
    const baseStorageUri = this.timesheetRepository.getStorageUri();
    const zip = new AdmZip(Buffer.from(buffer));
    const zipEntries = zip.getEntries();
    const errors = [];

    for (const entry of zipEntries) {
      try {
        if (entry.isDirectory) {
          continue; // Reine Ordner-Einträge überspringen
        }

        // --- resolve file name and relative path
        const relativeFilePath = entry.entryName;
        const fileName = basename(relativeFilePath, ".json");

        // --- validate file name
        if (!isMatch(fileName, "yyyy-MM")) {
          throw new Error(`Invalide file name found`);
        }

        // --- convert json to timesdata
        const fileBytes = entry.getData(); // Rohe Bytes der JSON-Datei
        const timesData = JSON.parse(fileBytes.toString());

        // --- get target directory
        const subFolder = dirname(relativeFilePath);
        const targetDir = subFolder === "." ? baseStorageUri : Uri.joinPath(baseStorageUri, subFolder);

        // --- write timesheet
        await this.timesheetRepository.writeFile(fileName, timesData, targetDir);
      } catch (error) {
        this.loggerService.error(
          "restoreEntryFailed",
          LOG_CONTEXT,
          {
            file,
            entry: entry.entryName,
            message: error instanceof Error ? error.message : String(error),
          },
        );
        errors.push({ name: entry.entryName, error });
      }
    }

    if (errors.length > 0) {
      this.loggerService.warn("restoreCompletedWithErrors", LOG_CONTEXT, { file, failedEntries: errors.length });
    } else {
      this.loggerService.info("restoreCompleted", LOG_CONTEXT, { file, entryCount: zipEntries.length });
    }

    return {
      success: errors.length === 0,
      errors: structuredClone(errors),
    };
  }

  // --- private ---

  // --- remove old backups, keep only the last 10
  private async cleanupOldBackups(): Promise<void> {
    const entries = await this.timesheetBackupRepository.list();
    const zipFiles = entries
      .filter((uri) => uri.fsPath.endsWith(".zip"))
      .sort((a, b) => a.fsPath.localeCompare(b.fsPath)); // Älteste zuerst (alphabetisch = zeitlich)

    if (zipFiles.length <= 10) {
      return; // Nicht zu viele, nichts zu löschen
    }

    const toDelete = zipFiles.slice(0, zipFiles.length - 10); // Älteste löschen
    for (const file of toDelete) {
      try {
        await workspace.fs.delete(file);
        this.loggerService.info("backupDeleted", LOG_CONTEXT, { file: file.fsPath });
      } catch (error) {
        this.loggerService.warn("backupDeleteFailed", LOG_CONTEXT, {
          file: file.fsPath,
          message: error instanceof Error ? error.message : String(error),
        });
      }
    }

    this.loggerService.info("backupCleanupCompleted", LOG_CONTEXT, {
      deletedCount: toDelete.length,
      remainingCount: 10,
    });
  }
}