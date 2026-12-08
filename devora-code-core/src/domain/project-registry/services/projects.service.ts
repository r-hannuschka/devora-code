import { ProjectsRepository } from "@/infrastructure/project-registry";
import { SettingsService } from "@/infrastructure/settings";
import type { ProjectEntry } from "@devora-code/api/project";
import { LoggerService } from "@devora-code/sdk";
import { container, singleton } from "tsyringe";
import { Uri } from "vscode";
import { isAbsolute } from "path";

const LOG_CONTEXT = "ProjectRegistry:Service:ProjectsService";

@singleton()
export class ProjectsService {
  private readonly logger = container.resolve(LoggerService);

  constructor(
    private readonly repository: ProjectsRepository,
    private readonly settings: SettingsService,
  ) {}

  async registerProject(uri: string): Promise<void> {
    const projectName = this.settings.get("projectName");
    if (!projectName) {
      this.logger.warn("projectRegistrationSkipped", LOG_CONTEXT, { uri, reason: "projectNameMissing" });
      return;
    }

    const existing = await this.repository.findByUri(uri);
    if (existing) {
      this.logger.debug("projectAlreadyRegistered", LOG_CONTEXT, { uri });
      return;
    }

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
    const filtered = projectsList.filter((project) => {
      if (ownName && project.projectName === ownName) {
        return true;
      }

      if (!linkedProjects || linkedProjects.length === 0) {
        return false;
      }
      return linkedProjects.includes(project.projectName)
    });
    this.logger.debug("registeredProjectsFiltered", LOG_CONTEXT, {
      total: projectsList.length,
      returned: filtered.length,
    });
    return filtered;
  }

  async updateProject(uri: string): Promise<ProjectEntry> {
    const existing = await this.repository.findByUri(uri);
    if (!existing) {
      this.logger.error("projectNotFound", LOG_CONTEXT, { uri });
      throw new Error(`Projekt mit URI "${uri}" nicht in Registry gefunden`);
    }

    const projectName = this.settings.get("projectName");
    if (!projectName) {
      this.logger.error("projectNameMissing", LOG_CONTEXT, { uri });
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
