import { PERMISSIONS } from './permission-names';

describe('PERMISSIONS registry', () => {
  it('keeps every permission string byte-identical to the backend policy name', () => {
    expect(PERMISSIONS).toEqual({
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
      notificationsMarkAllAsRead: 'notificationsMarkAllAsRead',
      conversationsCreateConversation: 'conversationsCreateConversation',
      conversationsGetMyConversations: 'conversationsGetMyConversations',
      conversationsGetConversationById: 'conversationsGetConversationById',
      messagesSendMessage: 'messagesSendMessage',
      messagesGetConversationMessages: 'messagesGetConversationMessages',
      messagesMarkConversationAsRead: 'messagesMarkConversationAsRead',
      messagesGetUnreadMessageCount: 'messagesGetUnreadMessageCount',
      messagesDownloadAttachment: 'messagesDownloadAttachment'
    });
  });

  it('contains no translated or renamed values', () => {
    for (const value of Object.values(PERMISSIONS)) {
      expect(value).toMatch(/^[a-z][A-Za-z]*$/);
    }
  });
});
