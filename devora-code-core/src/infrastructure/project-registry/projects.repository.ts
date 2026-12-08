import { singleton, inject } from "tsyringe";
import * as vscode from "vscode";
import { EXTENSION_CONTEXT_TOKEN } from "@/core/constants";
import { LoggerService } from "@devora-code/sdk";
import type { ProjectEntry } from "@devora-code/api/project";

const REGISTRY_FILENAME = "project-registry.json";

const LOG_CONTEXT = "ProjectRegistry:Repository:ProjectsRepository";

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
      this.logger.info("registryLoaded", LOG_CONTEXT, { path: this.registryPath.fsPath, count: this.cache.length });
    } catch {
      this.cache = [];
      needsPersist = true;
      this.logger.info("registryCreated", LOG_CONTEXT, { path: this.registryPath.fsPath });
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
      this.logger.info("projectUpdated", LOG_CONTEXT, { uri: copy.uri });
    } else {
      this.cache.push(copy);
      this.logger.info("projectAdded", LOG_CONTEXT, { uri: copy.uri });
    }

    await this.persist();
  }

  private async persist(): Promise<void> {
    const bytes = new TextEncoder().encode(JSON.stringify(this.cache, null, 2));
    await vscode.workspace.fs.writeFile(this.registryPath, bytes);
  }

  async delete(uri: string): Promise<void> {
    this.cache = this.cache.filter((p) => p.uri !== uri);
    this.logger.info("projectDeleted", LOG_CONTEXT, { uri });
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
        this.logger.warn("projectRemoved", LOG_CONTEXT, { uri: entry.uri, reason: "pathDoesNotExist" });
      }
    }

    this.cache = valid;

    if (this.cache.length !== before) {
      this.logger.info("registryCleaned", LOG_CONTEXT, { removed: before - this.cache.length });
      return true;
    }

    return false;
  }
}