import { of } from 'rxjs';

import { User } from '../../../admin/users/user.models';

/**
 * Dev-only fixtures for the Phase 5 screen review (plan §31.3 step 14).
 *
 * `/dashboard/**` is guarded and needs a live API, so the users list and form are
 * reviewed on `/dev/users/**` with these stubs injected at the route. They are
 * reached only through `design-system.routes.ts`, which a production build
 * replaces with an empty module — no fixture and no override ships.
 */
export const DEV_USERS: readonly User[] = [
  {
    id: 1,
    firstName: 'سارا',
    lastName: 'کاظمی',
    phone: '09121234567',
    email: 'sara@example.org',
    disabled: false,
    nationalCode: '0012345678',
    createdAt: '2025-01-05T10:00:00Z'
  },
  {
    id: 2,
    firstName: 'علی',
    lastName: 'رضایی',
    phone: '09351112233',
    email: '',
    disabled: false,
    nationalCode: null,
    createdAt: '2024-12-21T08:30:00Z'
  },
  {
    id: 3,
    firstName: 'مریم',
    lastName: 'احمدی',
    phone: '09197778899',
    email: 'maryam@example.org',
    disabled: true,
    nationalCode: '1122334455',
    createdAt: '2024-11-02T16:45:00Z'
  },
  {
    id: 4,
    firstName: 'حسین',
    lastName: 'موسوی',
    phone: '09024445566',
    email: '',
    disabled: false,
    nationalCode: null,
    createdAt: '2024-10-18T09:15:00Z'
  }
];

export const DEV_USER_SERVICE = {
  getAllUsers: (params?: { page?: number; pageSize?: number }) =>
    of({
      isSuccess: true,
      data: {
        items: DEV_USERS,
        page: params?.page ?? 1,
        pageSize: params?.pageSize ?? 10,
        rowCount: 24,
        totalPages: 3
      }
    }),
  getUserById: (id: number) =>
    of({ isSuccess: true, data: DEV_USERS.find((user) => user.id === id) ?? DEV_USERS[0] }),
  createUser: () => of({ isSuccess: true }),
  updateUser: () => of({ isSuccess: true }),
  removeUser: () => of({ isSuccess: true }),
  disableUser: () => of({ isSuccess: true }),
  enableUser: () => of({ isSuccess: true }),
  revokeUser: () => of({ isSuccess: true })
};

/** Every permission granted, so the review sees the full set of actions. */
export const DEV_AUTH = {
  isLoggedIn: () => false,
  hasPermission: () => true,
  getCurrentUser: () => ({
    id: 1,
    firstName: 'مدیر',
    lastName: 'کاربران',
    phone: '09120000000'
  }),
  currentUser$: of(null),
  logout: () => of({ isSuccess: true })
};

/** Sessions fixtures — enough rows to show grouping and long device names. */
export const DEV_SESSIONS = [
  {
    id: 1,
    userAgent:
      'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36',
    refreshToken: 'dev-token-1',
    location: '192.168.1.20',
    loginDate: '2025-01-05T10:30:00Z'
  },
  {
    id: 2,
    userAgent:
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1',
    refreshToken: 'dev-token-2',
    location: '10.0.0.4',
    loginDate: '2024-12-28T18:05:00Z'
  },
  {
    id: 3,
    userAgent:
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Mobile Safari/537.36',
    refreshToken: 'dev-token-3',
    location: null,
    loginDate: '2024-12-11T07:45:00Z'
  }
];

export const DEV_USER_SERVICE_WITH_SESSIONS = {
  ...DEV_USER_SERVICE,
  getUserSessionsByUserId: () => of({ isSuccess: true, data: DEV_SESSIONS }),
  revokeSession: () => of({ isSuccess: true })
};

/** Health fixtures shaped exactly like the UI API's payload. */
export const DEV_HEALTH_CHECKS = [
  {
    id: 1,
    status: 'Healthy',
    onStateFrom: '2025-01-05T09:58:00Z',
    lastExecuted: '2025-01-05T10:00:00Z',
    uri: '',
    name: 'sql-server',
    discoveryService: null,
    entries: [
      {
        id: 1,
        name: 'sql-server',
        status: 'Healthy',
        description: null,
        duration: '00:00:00.0123000',
        tags: []
      }
    ],
    history: []
  },
  {
    id: 2,
    status: 'Healthy',
    onStateFrom: '2025-01-05T09:59:00Z',
    lastExecuted: '2025-01-05T10:00:00Z',
    uri: '',
    name: 'redis',
    discoveryService: null,
    entries: [
      {
        id: 2,
        name: 'redis',
        status: 'Healthy',
        description: null,
        duration: '00:00:00.0041000',
        tags: []
      },
      {
        id: 3,
        name: 'disk-space',
        status: 'Degraded',
        description: null,
        duration: '00:00:00.0310000',
        tags: []
      }
    ],
    history: []
  }
];

export const DEV_HEALTH_SERVICE = {
  getHealthChecks: () => of(DEV_HEALTH_CHECKS)
};

/** Fee fixtures: the seeded record is 1,000 IRR, the money trap of §12.4. */
export const DEV_PLATFORM_FEE = { amount: 1000, currency: 'IRR', updatedAt: '2025-01-05T10:00:00Z' };

export const DEV_PLATFORM_FEE_SERVICE = {
  get: () => of({ isSuccess: true, data: DEV_PLATFORM_FEE }),
  update: () => of({ isSuccess: true, data: DEV_PLATFORM_FEE })
};
