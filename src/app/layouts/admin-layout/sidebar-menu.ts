export interface SidebarMenuItem {
  title: string;
  icon?: string;
  route?: string;
  permission?: string;
  children?: SidebarMenuItem[];
}

export const sidebarMenu: SidebarMenuItem[] = [
  {
    title: 'داشبورد',
    icon: 'bx-home-circle',
    children: [
      {
        title: 'صفحه اصلی',
        route: 'index',
      }
    ]
  },

  {
    title: 'کاربران',
    icon: 'bx-user',
    children: [
      {
        title: 'لیست کاربران',
        route: 'users/list',
        permission: 'usersGetAllUsers'
      },
    ]
  }
];
