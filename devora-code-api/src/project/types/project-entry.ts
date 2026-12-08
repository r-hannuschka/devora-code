/** Ein registriertes Projekt mit seinen Storage-Pfaden */
export interface ProjectEntry {
  uri: string;
  projectName: string;
  timesheetStorageDir: string;
  backupStorageDir: string;
}
