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
  platformBookingFeeUpdate: 'platformBookingFeeUpdate',
  bookingsCreateBooking: 'bookingsCreateBooking',
  bookingsGetCustomerBookings: 'bookingsGetCustomerBookings',
  bookingsGetBookingHistory: 'bookingsGetBookingHistory',
  bookingsCancelBooking: 'bookingsCancelBooking',
  bookingsRescheduleBooking: 'bookingsRescheduleBooking',
  paymentsGetBookingPayment: 'paymentsGetBookingPayment',
  paymentsRetryBookingPayment: 'paymentsRetryBookingPayment',
  serviceProvidersCreateProfile: 'serviceProvidersCreateProfile',
  serviceProvidersGetProfile: 'serviceProvidersGetProfile',
  serviceProvidersUpdateProfile: 'serviceProvidersUpdateProfile',
  serviceProvidersActivateProfile: 'serviceProvidersActivateProfile',
  serviceProvidersDeactivateProfile: 'serviceProvidersDeactivateProfile',
  serviceProvidersChangeSlug: 'serviceProvidersChangeSlug',
  servicesCreateService: 'servicesCreateService',
  servicesGetAllServices: 'servicesGetAllServices',
  servicesGetServiceById: 'servicesGetServiceById',
  servicesUpdateService: 'servicesUpdateService',
  servicesActivateServiceById: 'servicesActivateServiceById',
  servicesDeactivateServiceById: 'servicesDeactivateServiceById',
  schedulesGetWorkingSchedule: 'schedulesGetWorkingSchedule',
  schedulesAddWorkingTimeRange: 'schedulesAddWorkingTimeRange',
  schedulesUpdateWorkingTimeRange: 'schedulesUpdateWorkingTimeRange',
  schedulesEnableWorkingTimeRangeById: 'schedulesEnableWorkingTimeRangeById',
  schedulesDisableWorkingTimeRangeById: 'schedulesDisableWorkingTimeRangeById',
  schedulesGetScheduleExceptions: 'schedulesGetScheduleExceptions',
  schedulesSetScheduleException: 'schedulesSetScheduleException',
  schedulesRemoveScheduleException: 'schedulesRemoveScheduleException',
  bookingsGetProviderBookings: 'bookingsGetProviderBookings',
  bookingsConfirmBooking: 'bookingsConfirmBooking',
  bookingsCompleteBooking: 'bookingsCompleteBooking',
  bookingsMarkBookingAsNoShow: 'bookingsMarkBookingAsNoShow',
  notificationsGetMyNotifications: 'notificationsGetMyNotifications',
  notificationsGetUnreadCount: 'notificationsGetUnreadCount',
  notificationsMarkAsRead: 'notificationsMarkAsRead',
  notificationsMarkAllAsRead: 'notificationsMarkAllAsRead'
} as const;

export type PermissionName = (typeof PERMISSIONS)[keyof typeof PERMISSIONS];
