import type { ProjectApi } from '@/core/api';
import { inject } from '@angular/core';
import type { ProjectEntry, ListProjectsCommand, CleanProjectsCommand, CleanProjectsResponse } from '@devora-code/api/project';
import type { Observable } from 'rxjs';
import { VsCodeBridge } from './vscode-bridge';

/** ProjectApi Implementierung — ruft VS Code Core Commands auf */
export class ProjectApiService implements ProjectApi {
  private readonly vscode = inject(VsCodeBridge);

  list(): Observable<ProjectEntry[]> {
    return this.vscode.request<ProjectEntry[]>({
      id: crypto.randomUUID(),
      type: 'project:list',
    } as ListProjectsCommand);
  }

  clean(): Observable<CleanProjectsResponse> {
    return this.vscode.request<CleanProjectsResponse>({
      id: crypto.randomUUID(),
      type: 'project:clean',
    } as CleanProjectsCommand);
  }
}
