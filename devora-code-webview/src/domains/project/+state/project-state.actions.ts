import type { ProjectEntry } from '@devora-code/api/project';

export class SetProject {
  static readonly type = '[Project] set project';
  constructor(public readonly project: ProjectEntry) {}
}
