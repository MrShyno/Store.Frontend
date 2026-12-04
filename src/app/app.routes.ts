import { Routes } from '@angular/router';

import { authenticateGuard } from './core/guards/authenticate.guard';
import { hasPermissionGuard } from './core/guards/permission.guard';
import { PERMISSIONS } from './core/permissions/permission-names';
import { AdminLayout } from './layouts/admin-layout/admin-layout';
import { NotFound } from './features/not-found/not-found';

export const routes: Routes = [
  {
    path: 'auth',
    loadComponent: () => import('./layouts/auth-layout/auth-layout')
      .then(m => m.AuthLayout),
    children: [
      {
        path: 'login',
        loadComponent: () => import('./features/auth/login/login')
          .then(m => m.Login)
      },
      {
        path: 'register',
        loadComponent: () => import('./features/auth/register/register')
          .then(m => m.Register)
      },
      { path: '', redirectTo: 'login', pathMatch: 'full' }
    ]
  },
  {
    path: 'dashboard',
    component: AdminLayout,
    canActivate: [authenticateGuard],
    children: [
      {
        path: 'index',
        loadComponent: () => import('./features/admin/dashboard/index')
          .then(m => m.Index)
      },
      {
        path: 'users/list',
        canActivate: [hasPermissionGuard(PERMISSIONS.usersGetAllUsers)],
        loadComponent: () => import('./features/admin/users/list/user-list')
          .then(m => m.UserList)
      },
      {
        path: 'users/create',
        canActivate: [hasPermissionGuard(PERMISSIONS.usersCreateUser)],
        loadComponent: () => import('./features/admin/users/form/form')
          .then(m => m.UserForm)
      },
      {
        path: 'users/edit/:id',
        canActivate: [hasPermissionGuard(PERMISSIONS.usersUpdateUser)],
        loadComponent: () => import('./features/admin/users/form/form')
          .then(m => m.UserForm)
      },
      {
        path: 'users/view/:id',
        canActivate: [hasPermissionGuard(PERMISSIONS.usersGetUserById)],
        loadComponent: () => import('./features/admin/users/form/form')
          .then(m => m.UserForm)
      },
      {
        path: 'user/sessions',
        canActivate: [hasPermissionGuard(PERMISSIONS.userSessionGetUserSessionsByUserId)],
        loadComponent: () => import('./features/admin/sessions/list/user-session-list')
          .then(m => m.UserSessionList)
      },
      { path: '', redirectTo: 'index', pathMatch: 'full' }
    ]
  },
  { path: '', redirectTo: '/dashboard/index', pathMatch: 'full' },
  { path: '**', component: NotFound }
];
