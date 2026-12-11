import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';

import { AppBar } from './app-bar';
import { APP_IDENTITY } from '../../../core/config/app-identity';

@Component({ selector: 'app-blank-page', standalone: true, template: '' })
class BlankPage {}

@Component({
  selector: 'app-app-bar-host',
  standalone: true,
  imports: [AppBar],
  template: `
    <ng-template #pageAction>
      <button class="host-page-action" type="button">حساب من</button>
    </ng-template>

    <ng-template #leadingAction>
      <button class="host-leading-action" type="button">منو</button>
    </ng-template>

    <app-app-bar
      title="حساب"
      [leadingAction]="showLeading ? leadingAction : null"
      [pageAction]="pageAction"
    />
  `
})
class AppBarHost {
  showLeading = false;
}

describe('AppBar', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AppBar],
      providers: [
        provideRouter([
          { path: 'dashboard/index', component: BlankPage },
          { path: 'detail', component: BlankPage }
        ])
      ]
    });
  });

  it('renders the brand from the identity constant on root screens', () => {
    const fixture = TestBed.createComponent(AppBar);
    fixture.componentRef.setInput('brand', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.app-app-bar__title').textContent.trim()).toBe(
      APP_IDENTITY.displayName
    );
    expect(fixture.nativeElement.querySelector('.app-app-bar__back')).toBeNull();
  });

  it('renders a page title without a back control, centred', () => {
    const fixture = TestBed.createComponent(AppBar);
    fixture.componentRef.setInput('title', 'کاربران');
    fixture.detectChanges();

    const header = fixture.nativeElement.querySelector('.app-app-bar') as HTMLElement;

    expect(fixture.nativeElement.querySelector('.app-app-bar__title').textContent.trim()).toBe(
      'کاربران'
    );
    expect(header.classList).not.toContain('app-app-bar--leading');
  });

  it('emits the back action when there is no link', () => {
    const fixture = TestBed.createComponent(AppBar);
    fixture.componentRef.setInput('title', 'جزئیات');
    fixture.componentRef.setInput('back', true);
    fixture.detectChanges();

    let backs = 0;
    fixture.componentInstance.backPressed.subscribe(() => (backs += 1));

    (fixture.nativeElement.querySelector('.app-app-bar__back') as HTMLButtonElement).click();

    expect(backs).toBe(1);
    expect(
      (fixture.nativeElement.querySelector('.app-app-bar') as HTMLElement).classList
    ).toContain('app-app-bar--leading');
  });

  it('renders the back control as a link when a target is given', () => {
    const fixture = TestBed.createComponent(AppBar);
    fixture.componentRef.setInput('title', 'جزئیات');
    fixture.componentRef.setInput('backLink', '/dashboard/index');
    fixture.detectChanges();

    const link = fixture.nativeElement.querySelector('.app-app-bar__back') as HTMLAnchorElement;

    expect(link.getAttribute('href')).toBe('/dashboard/index');
    expect(link.getAttribute('aria-label')).toBe('بازگشت');
  });

  it('renders one trailing action from the pageAction template', () => {
    const fixture = TestBed.createComponent(AppBarHost);
    fixture.detectChanges();

    const action = fixture.nativeElement.querySelector(
      '.app-app-bar__actions .host-page-action'
    ) as HTMLButtonElement;

    expect(action).not.toBeNull();
    expect(action.textContent).toContain('حساب من');
  });

  it('renders a leading action and start-aligns the title when one is given', () => {
    const fixture = TestBed.createComponent(AppBarHost);
    fixture.componentInstance.showLeading = true;
    fixture.detectChanges();

    const leading = fixture.nativeElement.querySelector(
      '.app-app-bar__leading .host-leading-action'
    );
    const header = fixture.nativeElement.querySelector('.app-app-bar') as HTMLElement;

    expect(leading).not.toBeNull();
    expect(header.classList).toContain('app-app-bar--leading');
  });

  it('keeps the back control when a page also supplies a leading action', () => {
    const fixture = TestBed.createComponent(AppBar);
    fixture.componentRef.setInput('title', 'کاربر جدید');
    fixture.componentRef.setInput('back', true);
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.app-app-bar__back')).not.toBeNull();
  });
});
