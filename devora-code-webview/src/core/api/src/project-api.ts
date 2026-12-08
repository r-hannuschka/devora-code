import { InjectionToken } from '@angular/core';
import type { ProjectEntry } from '@devora-code/api/project';
import type { Observable } from 'rxjs';

/** Project Registry API — registrierte Projekte abfragen, bereinigen */
export interface ProjectApi {
  list(): Observable<ProjectEntry[]>;

  clean(): Observable<boolean>;
}

export const ProjectApi = new InjectionToken<ProjectApi>('Project Registry API');
