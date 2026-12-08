import { Component, inject, ViewEncapsulation } from '@angular/core';
import { MatFormField, MatLabel, MatOption, MatSelect } from '@angular/material/select';
import { ProjectSelectorService } from './project-selector.service';
import type { ProjectEntry } from '@devora-code/api/project';

@Component({
  selector: 'devora-code-project-selector',
  imports: [MatFormField, MatSelect, MatOption],
  templateUrl: './project-selector.component.html',
  encapsulation: ViewEncapsulation.None,
  providers: [ProjectSelectorService],
})
export class ProjectSelectorComponent {
  protected readonly selectorService = inject(ProjectSelectorService);

  compareProjects(project1: ProjectEntry | null, project2: ProjectEntry | null): boolean {
    console.log('Compare läuft:', project1, project2); // Test, ob sie überhaupt aufgerufen wird!
    return project1 && project2 ? project1.uri === project2.uri : project1 === project2;
  }

}
