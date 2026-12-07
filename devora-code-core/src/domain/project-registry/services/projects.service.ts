import { ProjectsRepository } from "@/infrastructure/project-registry";
import { SettingsService } from "@/infrastructure/settings";
import type { ProjectEntry } from "@devora-code/api/project";
import { singleton } from "tsyringe";
import { Uri } from "vscode";
import { isAbsolute } from "path";

@singleton()
export class ProjectsService {
  constructor(
    private readonly repository: ProjectsRepository,
    private readonly settings: SettingsService,
  ) {}

  async registerProject(uri: string): Promise<void> {
    const projectName = this.settings.get("projectName");
    if (!projectName) return;

    const existing = await this.repository.findByUri(uri);
    if (existing) return;

    const entry = this.buildEntry(uri, projectName);
    await this.repository.save(entry);
  }

  async removeProject(uri: string): Promise<void> {
    await this.repository.delete(uri);
  }

  async getRegisteredProjects(): Promise<ProjectEntry[]> {
    const linkedProjects = this.settings.get("linkedProjects");
    const ownName = this.settings.get('projectName');

    const projectsList = await this.repository.findAll();
    return projectsList.filter((project) => {
      if (ownName && project.projectName === ownName) {
        return true;
      }

      if (!linkedProjects || linkedProjects.length === 0) {
        return false;
      }
      return linkedProjects.includes(project.projectName)
    });
  }

  async updateProject(uri: string): Promise<ProjectEntry> {
    const existing = await this.repository.findByUri(uri);
    if (!existing) {
      throw new Error(`Projekt mit URI "${uri}" nicht in Registry gefunden`);
    }

    const projectName = this.settings.get("projectName");
    if (!projectName) {
      throw new Error("Kein projectName in settings konfiguriert");
    }

    const entry = this.buildEntry(uri, projectName);
    await this.repository.save(entry);
    return entry;
  }

  async clean(): Promise<boolean> {
    return this.repository.cleanup();
  }

  private buildEntry(uri: string, projectName: string): ProjectEntry {
    return {
      uri,
      projectName,
      timesheetStorageDir: this.resolveStorageDir(uri, this.settings.get("timesheetStorageDir") ?? "./.devora-code/timesheets"),
      backupStorageDir: this.resolveStorageDir(uri, this.settings.get("backupStorageDir") ?? "./.devora-code/backup"),
    };
  }

  private resolveStorageDir(projectRoot: string, storageDir: string): string {
    if (isAbsolute(storageDir)) {
      return storageDir;
    }
    return Uri.joinPath(Uri.parse(projectRoot), storageDir).toString();
  }
}
