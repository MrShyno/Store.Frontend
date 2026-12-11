import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { Title } from '@angular/platform-browser';
import { TitleStrategy, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';

import { APP_IDENTITY } from './app-identity';
import { AppTitleStrategy, formatDocumentTitle } from './app-title.strategy';

@Component({ selector: 'app-blank-page', standalone: true, template: '' })
class BlankPage {}

describe('APP_IDENTITY (§32.3 #16)', () => {
  it('is the displayed product identity, in one constant', () => {
    expect(APP_IDENTITY.displayName).toBe('کاربن');
    expect(APP_IDENTITY.documentTitleSuffix).toBe('کاربن');
    expect(APP_IDENTITY.supportLabel).toBe('پشتیبانی کاربن');
  });

  it('formats inner pages and root/auth pages', () => {
    expect(formatDocumentTitle('کاربران')).toBe('کاربران | کاربن');
    expect(formatDocumentTitle(null)).toBe('کاربن');
    expect(formatDocumentTitle(undefined)).toBe('کاربن');
    expect(formatDocumentTitle('   ')).toBe('کاربن');
  });
});

describe('AppTitleStrategy', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([
          { path: 'inner', title: 'کاربران', component: BlankPage },
          { path: 'root', component: BlankPage }
        ]),
        { provide: TitleStrategy, useClass: AppTitleStrategy }
      ]
    });
  });

  it('puts a page title before the brand', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/inner');

    expect(TestBed.inject(Title).getTitle()).toBe('کاربران | کاربن');
  });

  it('uses the brand alone when the route has no title', async () => {
    const harness = await RouterTestingHarness.create();

    await harness.navigateByUrl('/root');

    expect(TestBed.inject(Title).getTitle()).toBe('کاربن');
  });
});
