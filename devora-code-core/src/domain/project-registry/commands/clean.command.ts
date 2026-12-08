import { RegisterCommand, type CommandHandler } from "@devora-code/sdk";
import { container } from "tsyringe";
import type { CleanProjectsResponse } from "@devora-code/api/project";
import { ProjectsService } from "../services/projects.service";

@RegisterCommand("project:clean")
export class CleanProjectsHandler implements CommandHandler<CleanProjectsResponse> {
  async execute(): Promise<CleanProjectsResponse> {
    const service = container.resolve(ProjectsService);
    return service.clean();
  }
}
