import { ProjectsService } from "@/domain/project-registry";
import { ProjectsRepository } from "@/infrastructure/project-registry";
import { singleton } from "tsyringe";
import { Disposable, workspace } from "vscode";

@singleton()
export class ProjectRegistrationHandler implements Disposable {
  private readonly disposables: Disposable[] = [];

  constructor(
    private readonly projectsRepository: ProjectsRepository,
    private readonly projectsService: ProjectsService,
  ) {}

  async initialize(): Promise<void> {
    await this.projectsRepository.init();
    await this.registerCurrentWorkspace();

    this.disposables.push(
      workspace.onDidChangeWorkspaceFolders(() => this.registerCurrentWorkspace()),
      workspace.onDidChangeConfiguration((e) => {
        if (e.affectsConfiguration("devora-code.projectName")) {
          this.registerCurrentWorkspace();
        }
      }),
    );
  }

  private async registerCurrentWorkspace(): Promise<void> {
    const uri = workspace.workspaceFolders?.[0]?.uri.toString();
    if (uri) {
      await this.projectsService.registerProject(uri);
    }
  }

  dispose(): void {
    this.disposables.forEach((d) => d.dispose());
  }
}
