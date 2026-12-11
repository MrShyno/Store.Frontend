import { environment } from '../../../../environments/environment';
import { routes } from '../../../app.routes';
import { designSystemRoutes } from './design-system.routes';
import { designSystemRoutes as productionDesignSystemRoutes } from './design-system.routes.production';

describe('design-system showcase gating (§31.3 step 12)', () => {
  it('registers no route through the production replacement', () => {
    expect(productionDesignSystemRoutes()).toEqual([]);
  });

  it('registers the gallery with five section tabs plus the admin shell preview', () => {
    const devRoutes = designSystemRoutes();

    expect(devRoutes.length).toBe(4);

    const parent = devRoutes[0];

    expect(parent.path).toBe('dev/design-system');
    expect(parent.title).toBe('سیستم طراحی');
    expect(typeof parent.loadComponent).toBe('function');
    expect(parent.children?.length).toBe(6);
    expect(parent.children?.map((child) => child.path)).toEqual([
      'sample',
      'colors',
      'typography',
      'components',
      'states',
      ''
    ]);
    expect(parent.children?.[5].redirectTo).toBe('sample');
    expect(parent.children?.slice(0, 5).every((child) => typeof child.loadComponent === 'function'))
      .toBe(true);
  });

  it('is part of the app routes exactly when the build is not production', () => {
    const registered = routes.some((route) => route.path === 'dev/design-system');

    expect(registered).toBe(!environment.production);
  });

  it('registers the users screen review with stubbed services (§31.3 step 14)', () => {
    const users = designSystemRoutes().find((route) => route.path === 'dev/users');

    expect(users?.providers?.length).toBe(2);
    expect(users?.children?.map((child) => child.path)).toEqual([
      'list',
      'create',
      'view/:id',
      ''
    ]);
    expect(routes.some((route) => route.path === 'dev/users')).toBe(!environment.production);
  });

  it('registers the step-15 screen review with stubbed services', () => {
    const admin = designSystemRoutes().find((route) => route.path === 'dev/admin');

    expect(admin?.providers?.length).toBe(4);
    expect(admin?.children?.map((child) => child.path)).toEqual([
      'sessions',
      'health',
      'platform-fee',
      ''
    ]);
    expect(routes.some((route) => route.path === 'dev/admin')).toBe(!environment.production);
  });

  it('registers the admin shell preview only in a dev build (§31.3 step 13)', () => {
    const preview = designSystemRoutes().find((route) => route.path === 'dev/admin-shell');

    expect(preview?.children?.length).toBe(1);
    expect(typeof preview?.children?.[0].loadComponent).toBe('function');
    expect(routes.some((route) => route.path === 'dev/admin-shell')).toBe(
      !environment.production
    );
  });

  it('keeps the wildcard route last', () => {
    expect(routes[routes.length - 1].path).toBe('**');
  });
});
