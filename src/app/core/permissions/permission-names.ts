/**
 * Every permission string the frontend checks, in one place.
 * Values are byte-identical to the backend policy names and must never be
 * translated or renamed (§24.6d).
 */
export const PERMISSIONS = {
  usersGetAllUsers: 'usersGetAllUsers',
  usersCreateUser: 'usersCreateUser',
  usersUpdateUser: 'usersUpdateUser',
  usersGetUserById: 'usersGetUserById',
  usersRemoveUser: 'usersRemoveUser',
  usersDisableUserById: 'usersDisableUserById',
  userSessionGetUserSessionsByUserId: 'userSessionGetUserSessionsByUserId',
  platformBookingFeeGet: 'platformBookingFeeGet',
  platformBookingFeeUpdate: 'platformBookingFeeUpdate'
} as const;

export type PermissionName = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
