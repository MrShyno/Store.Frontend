export const environment = {
  production: true,
  // No production origin is known yet (Q-P1-3). Leaving it empty makes the
  // application fail loudly on the first API use instead of silently calling
  // a placeholder host such as https://server.com.
  apiOrigin: '',
  apiPrefix: '/api/v1'
};
