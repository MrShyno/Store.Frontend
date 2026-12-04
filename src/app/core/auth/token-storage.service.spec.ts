import { TestBed } from '@angular/core/testing';

import { TokenStorageService } from './token-storage.service';

describe('TokenStorageService (characterization)', () => {
  let service: TokenStorageService;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(TokenStorageService);
  });

  it('starts without tokens', () => {
    expect(service.getAccessToken()).toBeNull();
    expect(service.getRefreshToken()).toBeNull();
    expect(service.hasTokens()).toBe(false);
  });

  it('keeps access and refresh tokens in memory only', () => {
    service.setTokens('access-1', 'refresh-1');

    expect(service.getAccessToken()).toBe('access-1');
    expect(service.getRefreshToken()).toBe('refresh-1');
    expect(service.hasTokens()).toBe(true);
    expect(sessionStorage.length).toBe(0);
  });

  it('replaces both tokens on a new set', () => {
    service.setTokens('access-1', 'refresh-1');
    service.setTokens('access-2', 'refresh-2');

    expect(service.getAccessToken()).toBe('access-2');
    expect(service.getRefreshToken()).toBe('refresh-2');
  });

  it('clears both tokens', () => {
    service.setTokens('access-1', 'refresh-1');
    service.clearTokens();

    expect(service.getAccessToken()).toBeNull();
    expect(service.getRefreshToken()).toBeNull();
    expect(service.hasTokens()).toBe(false);
  });
});
