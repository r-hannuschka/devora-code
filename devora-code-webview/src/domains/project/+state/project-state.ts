import { Action, State, type StateContext } from '@ngxs/store';
import { patch } from '@ngxs/store/operators';
import { Injectable } from '@angular/core';
import { SetProject } from './project-state.actions';
import type { ProjectStateModel } from './project-state.model';

@State<ProjectStateModel>({
  name: 'ProjectState',
  defaults: {
    project: null,
  },
})
@Injectable()
export class ProjectState {
  @Action(SetProject)
  protected setProject(ctx: StateContext<ProjectStateModel>, { project }: SetProject) {
    ctx.setState(patch({ project }));
  }
}
