import { RegisterCommand, type CommandHandler } from "@devora-code/sdk";
import { container } from "tsyringe";
import type { UpdateProjectResponse } from "@devora-code/api/project";
import { ProjectsService } from "../services/projects.service";
import { LoggerService } from "@/infrastructure/logger";
import { workspace } from "vscode";

const LOG_CONTEXT = "ProjectRegistry:Command:UpdateProjectHandler";

@RegisterCommand("project:update")
export class UpdateProjectHandler implements CommandHandler<UpdateProjectResponse> {
  private readonly logger = container.resolve(LoggerService);

  async execute(): Promise<UpdateProjectResponse> {
    this.logger.debug("executing", LOG_CONTEXT);

    const service = container.resolve(ProjectsService);

    const uri = workspace.workspaceFolders?.[0]?.uri.toString();
    if (!uri) {
      this.logger.error("pathDoesNotExist: Keine Workspace-Root gefunden", LOG_CONTEXT);
      throw new Error("pathDoesNotExist: Keine Workspace-Root gefunden");
    }

    const entry = await service.updateProject(uri);

    this.logger.debug("completed: uri={uri}", LOG_CONTEXT);
    return entry;
  }
}
