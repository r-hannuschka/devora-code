import { ProjectApi } from '@/core/api';
import { Service, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import type { ProjectEntry } from '@devora-code/api/project';
import { Store } from '@ngxs/store';
import { SetProject } from '../../+state/project-state.actions';
import { ProjectStateSelectors } from '../../+state/project-state.selectors';

@Service({ autoProvided: false })
export class ProjectSelectorService {
  private readonly projectApi = inject(ProjectApi);
  private readonly store = inject(Store);

  private readonly listResource = rxResource({
    stream: () => this.projectApi.list(),
  });

  readonly selectedProject = this.store.selectSignal(ProjectStateSelectors.project);

  readonly errors = computed(() => {
    const resource = this.listResource;
    if (resource.error()) {
      return resource.error()?.message ?? 'Unbekannter Fehler';
    }

    return null;
  });

  readonly projects = computed<ProjectEntry[]>(() => {
    const resource = this.listResource;
    if (resource.isLoading() || resource.error()) {
      return [];
    }

    return this.listResource.value() ?? [];
  });

  select(project: ProjectEntry): void {
    this.store.dispatch(new SetProject(project));
  }
}
