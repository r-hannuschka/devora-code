import { Selector } from '@ngxs/store';
import type { ProjectEntry } from '@devora-code/api/project';
import type { ProjectStateModel } from './project-state.model';
import { ProjectState } from './project-state';

export class ProjectStateSelectors {
  @Selector([ProjectState])
  static project(ctx: ProjectStateModel) {
    return ctx.project;
  }

  @Selector([ProjectStateSelectors.project])
  static timesheetDir(state: ProjectEntry | null) {
    return state?.timesheetStorageDir;
  }

  @Selector([ProjectStateSelectors.project])
  static backupDir(state: ProjectEntry | null) {
    return state?.backupStorageDir;
  }

  @Selector([ProjectStateSelectors.project])
  static name(state: ProjectEntry | null) {
    return state?.projectName;
  }
}
