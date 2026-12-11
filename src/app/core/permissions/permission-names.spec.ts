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
      platformBookingFeeUpdate: 'platformBookingFeeUpdate'
    });
  });

  it('contains no translated or renamed values', () => {
    for (const value of Object.values(PERMISSIONS)) {
      expect(value).toMatch(/^[a-z][A-Za-z]*$/);
    }
  });
});
