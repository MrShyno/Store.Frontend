import { Component } from '@angular/core';

import { createCommunicationRoutes } from './index';
import { CUSTOMER_ROUTES } from '../customer/customer.routes';
import { PROVIDER_ROUTES } from '../provider/provider.routes';

@Component({ selector: 'app-test-list-layout', standalone: true, template: '' })
class TestListLayout {}

@Component({ selector: 'app-test-detail-layout', standalone: true, template: '' })
class TestDetailLayout {}

describe('communication dual mounting (ADR-10)', () => {
  it('builds the list and detail routes with the mount layout and paths', () => {
    const routes = createCommunicationRoutes({
      listLayout: TestListLayout,
      detailLayout: TestDetailLayout,
      messagesBase: '/provider/messages',
      homePath: '/provider/bookings'
    });

    expect(routes.map((route) => route.path)).toEqual(['messages', 'messages/:id']);
    expect(routes[0].component).toBe(TestListLayout);
    expect(routes[1].component).toBe(TestDetailLayout);
    expect(routes[0].data?.['messagesBase']).toBe('/provider/messages');
    expect(routes[0].data?.['homePath']).toBe('/provider/bookings');
    expect(routes[1].data?.['title']).toBe('گفت‌وگو');
    expect(routes[1].data?.['backLink']).toBe('/provider/messages');
    expect(routes[0].canActivate?.length).toBe(1);
    expect(routes[1].canActivate?.length).toBe(1);
  });

  it('applies the extra area guard before the permission check', () => {
    const extraGuard = () => true;

    const routes = createCommunicationRoutes({
      listLayout: TestListLayout,
      detailLayout: TestDetailLayout,
      messagesBase: '/provider/messages',
      homePath: '/provider/bookings',
      guards: [extraGuard]
    });

    expect(routes[0].canActivate).toHaveLength(2);
    expect(routes[0].canActivate?.[0]).toBe(extraGuard);
    expect(routes[1].canActivate).toHaveLength(2);
    expect(routes[1].canActivate?.[0]).toBe(extraGuard);
  });

  it('is mounted under both /customer and /provider with their own paths', () => {
    const customerList = CUSTOMER_ROUTES.find((route) => route.path === 'messages');
    const customerDetail = CUSTOMER_ROUTES.find((route) => route.path === 'messages/:id');
    const providerList = PROVIDER_ROUTES.find((route) => route.path === 'messages');
    const providerDetail = PROVIDER_ROUTES.find((route) => route.path === 'messages/:id');

    expect(customerList?.data?.['messagesBase']).toBe('/customer/messages');
    expect(customerList?.data?.['homePath']).toBe('/customer/bookings');
    expect(customerDetail?.data?.['backLink']).toBe('/customer/messages');

    expect(providerList?.data?.['messagesBase']).toBe('/provider/messages');
    expect(providerList?.data?.['homePath']).toBe('/provider/bookings');
    expect(providerDetail?.data?.['backLink']).toBe('/provider/messages');
    expect(providerList?.canActivate).toHaveLength(2);
    expect(providerDetail?.canActivate).toHaveLength(2);
  });
});
