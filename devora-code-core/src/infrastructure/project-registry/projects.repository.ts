import { singleton, inject } from "tsyringe";
import * as vscode from "vscode";
import { EXTENSION_CONTEXT_TOKEN } from "@/core/constants";
import { LoggerService } from "@/infrastructure/logger";
import type { ProjectEntry } from "@devora-code/api/project";

const REGISTRY_FILENAME = "project-registry.json";

const LOG_CONTEXT = "ProjectRegistry";

@singleton()
export class ProjectsRepository {
  private readonly registryPath: vscode.Uri;
  private cache: ProjectEntry[] = [];

  constructor(
    @inject(EXTENSION_CONTEXT_TOKEN) extensionContext: vscode.ExtensionContext,
    private readonly logger: LoggerService,
  ) {
    this.registryPath = vscode.Uri.joinPath(extensionContext.globalStorageUri, REGISTRY_FILENAME);
  }

  async init(): Promise<void> {
    let needsPersist = false;

    try {
      const raw = await vscode.workspace.fs.readFile(this.registryPath);
      this.cache = JSON.parse(new TextDecoder().decode(raw)) as ProjectEntry[];
      this.logger.info(`Geladen: ${this.cache.length} Projekte`, LOG_CONTEXT);
    } catch (error: unknown) {

      console.log(JSON.stringify(error, null, 2));

      this.cache = [];
      needsPersist = true;
      this.logger.info("Neues Registry erstellt", LOG_CONTEXT);
    }

    const cleaned = await this.cleanup();
    if (needsPersist || cleaned) {
      await this.persist();
    }
  }

  async findByUri(uri: string): Promise<ProjectEntry | undefined> {
    return this.cache.find((p) => p.uri === uri);
  }

  async save(entry: ProjectEntry): Promise<void> {
    const copy = structuredClone(entry);
    const index = this.cache.findIndex((p) => p.uri === copy.uri);

    if (index > -1) {
      this.cache[index] = copy;
      this.logger.info(`Aktualisiert: ${copy.uri}`, LOG_CONTEXT);
    } else {
      this.cache.push(copy);
      this.logger.info(`Hinzugefügt: ${copy.uri}`, LOG_CONTEXT);
    }

    await this.persist();
  }

  private async persist(): Promise<void> {
    const bytes = new TextEncoder().encode(JSON.stringify(this.cache, null, 2));
    await vscode.workspace.fs.writeFile(this.registryPath, bytes);
  }

  async delete(uri: string): Promise<void> {
    this.cache = this.cache.filter((p) => p.uri !== uri);
    this.logger.info(`Gelöscht: ${uri}`, LOG_CONTEXT);
  }

  async findAll(): Promise<ProjectEntry[]> {
    return structuredClone(this.cache);
  }

  async cleanup(): Promise<boolean> {
    const before = this.cache.length;
    const valid: ProjectEntry[] = [];

    for (const entry of this.cache) {
      try {
        await vscode.workspace.fs.stat(vscode.Uri.parse(entry.uri));
        valid.push(entry);
      } catch {
        this.logger.info(`Entfernt: ${entry.uri} existiert nicht mehr`, LOG_CONTEXT);
      }
    }

    this.cache = valid;

    if (this.cache.length !== before) {
      this.logger.info(`Bereinigt: ${before - this.cache.length} Einträge`, LOG_CONTEXT);
      return true;
    }

    return false;
  }
}
