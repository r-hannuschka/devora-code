import { RegisterCommand, type CommandHandler, LoggerService } from "@devora-code/sdk";
import type { IssueList } from "@devora-code/api/issue";
import { container } from "tsyringe";
import { JiraIssueRepository } from "@/infrastructure/jira";

const LOG_CONTEXT = "Jira:Command:FetchJiraIssuesHandler";

@RegisterCommand("issues:list")
export class FetchJiraIssuesHandler implements CommandHandler<IssueList> {
  private readonly logger = container.resolve(LoggerService);

  async execute(): Promise<IssueList> {
    try {
      const repository = container.resolve(JiraIssueRepository);
      const issueList = await repository.listIssues();
      this.logger.info("fetchCompleted", LOG_CONTEXT, {
        total: issueList.total,
        count: issueList.count,
      });
      return issueList;
    } catch (error) {
      this.logger.error(
        "fetchFailed",
        LOG_CONTEXT,
        { message: error instanceof Error ? error.message : String(error) },
      );
      throw error;
    }
  }
}
