/**
 * Product settings — feature configuration that is not part of the visual
 * token layer or the API contract.
 *
 * `demoProviderSlug` is the optional public demo provider the landing page
 * links to. It is verified live against the dev database (`karbon-demo` is an
 * active provider with active services); when it is empty or `null`, every
 * landing demo link falls back to the in-page customer-experience preview.
 */
export interface AppSettings {
  readonly demoProviderSlug: string | null;
}

export const APP_SETTINGS: AppSettings = {
  demoProviderSlug: 'karbon-demo'
};
