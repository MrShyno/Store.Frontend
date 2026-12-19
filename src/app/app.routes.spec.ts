import { routes } from './app.routes';
import { LandingPage } from './features/landing/landing';

describe('app routes — public landing (Slice 8.1, ADR-20)', () => {
  const root = routes.find((route) => route.path === '' && route.pathMatch === 'full');

  it('serves the landing page at / as a lazy-loaded route with no shell or title', async () => {
    expect(root).toBeDefined();
    expect(root?.redirectTo).toBeUndefined();
    expect(root?.component).toBeUndefined();
    expect(root?.canActivate).toBeUndefined();
    expect(root?.loadChildren).toBeUndefined();
    expect(root?.title).toBeUndefined();
    expect(typeof root?.loadComponent).toBe('function');

    const loaded = await root?.loadComponent?.();

    expect(loaded).toBe(LandingPage);
  });

  it('keeps the landing route outside every app shell and before the wildcard', () => {
    const rootIndex = routes.indexOf(root as (typeof routes)[number]);
    const wildcardIndex = routes.findIndex((route) => route.path === '**');

    expect(rootIndex).toBeGreaterThanOrEqual(0);
    expect(wildcardIndex).toBeGreaterThan(rootIndex);
    expect(routes.at(-1)?.path).toBe('**');
  });
});
