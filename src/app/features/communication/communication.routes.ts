import { Type } from '@angular/core';
import { CanActivateFn, Routes } from '@angular/router';

import { hasPermissionGuard } from '../../core/guards/permission.guard';
import { PERMISSIONS } from '../../core/permissions/permission-names';

/** One area's mount of the shared communication feature (ADR-10). */
export interface CommunicationMountOptions {
  /** Layout that carries the bottom nav for the list route. */
  readonly listLayout: Type<unknown>;
  /** Detail layout that shows a back link and hides the bottom nav. */
  readonly detailLayout: Type<unknown>;
  /** This area's list path, e.g. `/customer/messages`. */
  readonly messagesBase: string;
  /** Where a forbidden/empty state returns, e.g. `/customer/bookings`. */
  readonly homePath: string;
  /** Extra guards before the permission check (e.g. provider profile gate). */
  readonly guards?: readonly CanActivateFn[];
}

/**
 * Communication routes factory — Slice 7.7, plan ADR-10, §22.3.
 *
 * The same two screens are mounted under `/customer/messages` and
 * `/provider/messages`; no code is duplicated and no area imports the other's
 * internals. The route data carries the mount's own list path, so a row in
 * the shared list navigates to the area the user is actually in.
 */
export function createCommunicationRoutes(options: CommunicationMountOptions): Routes {
  const extra = options.guards ?? [];

  return [
    {
      path: 'messages',
      component: options.listLayout,
      canActivate: [
        ...extra,
        hasPermissionGuard(PERMISSIONS.conversationsGetMyConversations, options.homePath)
      ],
      data: { messagesBase: options.messagesBase, homePath: options.homePath },
      children: [
        {
          path: '',
          title: 'پیام‌ها',
          loadComponent: () =>
            import('./conversations/conversation-list').then(
              (module) => module.ConversationListPage
            )
        }
      ]
    },
    {
      path: 'messages/:id',
      component: options.detailLayout,
      canActivate: [
        ...extra,
        hasPermissionGuard(
          PERMISSIONS.conversationsGetConversationById,
          options.messagesBase
        )
      ],
      data: {
        title: 'گفت‌وگو',
        backLink: options.messagesBase,
        messagesBase: options.messagesBase,
        homePath: options.homePath
      },
      children: [
        {
          path: '',
          title: 'گفت‌وگو',
          loadComponent: () =>
            import('./conversation/conversation').then((module) => module.ConversationPage)
        }
      ]
    }
  ];
}
