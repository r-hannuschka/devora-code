import type { ProjectEntry } from "@devora-code/api/project";
import { RegisterCommand, type CommandHandler } from "@devora-code/sdk";
import { container } from "tsyringe";
import { ProjectsService } from "../services/projects.service";

@RegisterCommand("project:list")
export class ListProjectsHandler implements CommandHandler<ProjectEntry[]> {
  async execute(): Promise<ProjectEntry[]> {
    const service = container.resolve(ProjectsService);
    return service.getRegisteredProjects();
  }
}
