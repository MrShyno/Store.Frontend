import { Routes } from '@angular/router';

/**
 * Production replacement for `design-system.routes.ts` (`angular.json` →
 * `fileReplacements`). The design-system gallery has no route and no dynamic
 * import in a production build, so no chunk for it is emitted.
 */
export function designSystemRoutes(): Routes {
  return [];
}
