import { providePortalRouter } from '@/core/portal-router';
import { ProjectState } from '@/domain/project';
import { SessionState } from '@/domain/session/+state';
import { IssueState } from '@/feature/issue/data-access';
import { ApplicationConfig, provideBrowserGlobalErrorListeners } from '@angular/core';
import { provideStore } from '@ngxs/store';
import { routerConfig } from './router.config';
import { provideAppApi } from './services/api.provider';
import { provideAppFormConfig } from './services/form.provider';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideStore([SessionState, IssueState, ProjectState]),
    providePortalRouter(routerConfig),
    provideAppApi(),
    provideAppFormConfig(),
  ],
};
