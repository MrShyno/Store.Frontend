import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { vi } from 'vitest';

import { SILENT_HTTP_ERRORS } from '../../../core/api/http-context';
import { AttachmentImage } from './attachment-image';
import { MessageAttachment } from '../communication.models';

const attachment: MessageAttachment = {
  id: 9,
  originalFileName: 'photo.png',
  contentType: 'image/png',
  fileSize: 1234
};

describe('AttachmentImage', () => {
  let fixture: ComponentFixture<AttachmentImage>;
  let http: HttpTestingController;
  const originalCreate = URL.createObjectURL;
  const originalRevoke = URL.revokeObjectURL;

  beforeEach(() => {
    URL.createObjectURL = vi.fn(() => 'blob:mock-url') as unknown as typeof URL.createObjectURL;
    URL.revokeObjectURL = vi.fn() as unknown as typeof URL.revokeObjectURL;
  });

  afterEach(() => {
    URL.createObjectURL = originalCreate;
    URL.revokeObjectURL = originalRevoke;
    vi.restoreAllMocks();
  });

  async function setup(): Promise<void> {
    await TestBed.configureTestingModule({
      imports: [AttachmentImage],
      providers: [provideHttpClient(), provideHttpClientTesting()]
    }).compileComponents();

    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(AttachmentImage);
    fixture.componentRef.setInput('attachment', attachment);
    fixture.detectChanges();
  }

  const text = (): string => fixture.nativeElement.textContent as string;

  it('loads the bytes as a Blob, renders the object URL, and revokes it on destroy', async () => {
    await setup();

    expect(fixture.nativeElement.querySelector('.att-image--loading')).toBeTruthy();

    const request = http.expectOne((candidate) =>
      candidate.url.endsWith('/customer/conversations/attachments/9')
    );

    expect(request.request.method).toBe('GET');
    expect(request.request.responseType).toBe('blob');
    expect(request.request.withCredentials).toBe(true);
    expect(request.request.context.get(SILENT_HTTP_ERRORS)).toBe(true);

    request.flush(new Blob(['png'], { type: 'image/png' }));
    fixture.detectChanges();

    expect(URL.createObjectURL).toHaveBeenCalled();
    const image = fixture.nativeElement.querySelector('.att-image__img') as HTMLImageElement;

    expect(image.getAttribute('src')).toBe('blob:mock-url');

    fixture.destroy();

    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:mock-url');
    http.verify();
  });

  it('opens the lightbox sheet and offers a download action', async () => {
    await setup();

    http
      .expectOne((candidate) =>
        candidate.url.endsWith('/customer/conversations/attachments/9')
      )
      .flush(new Blob(['png'], { type: 'image/png' }));
    fixture.detectChanges();

    const clickSpy = vi
      .spyOn(HTMLAnchorElement.prototype, 'click')
      .mockImplementation(() => {});

    (fixture.nativeElement.querySelector('.att-image__thumb') as HTMLButtonElement).click();
    fixture.detectChanges();

    expect(text()).toContain('دانلود تصویر');
    expect(fixture.nativeElement.querySelector('.att-image__full')).toBeTruthy();

    const download = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
    ).find((button) => button.textContent?.includes('دانلود تصویر'))!;

    download.click();

    expect(clickSpy).toHaveBeenCalled();
    fixture.destroy();
    http.verify();
  });

  it('shows a Persian fallback and retries after a failed load', async () => {
    await setup();

    http
      .expectOne((candidate) =>
        candidate.url.endsWith('/customer/conversations/attachments/9')
      )
      .flush(new Blob([]), { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(text()).toContain('تصویر بارگذاری نشد.');

    const retry = Array.from(
      fixture.nativeElement.querySelectorAll('button') as NodeListOf<HTMLButtonElement>
    ).find((button) => button.textContent?.includes('تلاش دوباره'))!;

    retry.click();
    fixture.detectChanges();

    http
      .expectOne((candidate) =>
        candidate.url.endsWith('/customer/conversations/attachments/9')
      )
      .flush(new Blob(['png'], { type: 'image/png' }));
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('.att-image__img')).toBeTruthy();
    fixture.destroy();
    http.verify();
  });

  it('fails safely when object URLs are unavailable', async () => {
    URL.createObjectURL = undefined as unknown as typeof URL.createObjectURL;
    await setup();

    http
      .expectOne((candidate) =>
        candidate.url.endsWith('/customer/conversations/attachments/9')
      )
      .flush(new Blob(['png'], { type: 'image/png' }));
    fixture.detectChanges();

    expect(text()).toContain('تصویر بارگذاری نشد.');
    fixture.destroy();
    http.verify();
  });
});
