import { Component, inject, ViewEncapsulation } from '@angular/core';
import { MatFormField, MatLabel, MatOption, MatSelect } from '@angular/material/select';
import { ProjectSelectorService } from './project-selector.service';

@Component({
  selector: 'devora-code-project-selector',
  imports: [MatFormField, MatSelect, MatOption, MatLabel],
  templateUrl: './project-selector.component.html',
  encapsulation: ViewEncapsulation.None,
  providers: [ProjectSelectorService],
})
export class ProjectSelectorComponent {
  protected readonly selectorService = inject(ProjectSelectorService);
}
