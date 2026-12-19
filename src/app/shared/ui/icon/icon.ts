import { ChangeDetectionStrategy, Component, computed, input } from '@angular/core';

/**
 * Every glyph the app ships — a semantic name, never a vendor icon-font class.
 * Directional names are expressed for RTL: `chevron-start` points to the inline
 * start (right), `chevron-end` to the inline end (left).
 */
export type IconName =
  | 'alert'
  | 'bell'
  | 'briefcase'
  | 'calendar'
  | 'card'
  | 'check'
  | 'chevron-down'
  | 'chevron-end'
  | 'chevron-start'
  | 'clock'
  | 'close'
  | 'download'
  | 'eye'
  | 'eye-off'
  | 'grid'
  | 'home'
  | 'image'
  | 'inbox'
  | 'info'
  | 'layers'
  | 'link'
  | 'lock'
  | 'logout'
  | 'map-pin'
  | 'menu'
  | 'message'
  | 'minus'
  | 'monitor'
  | 'palette'
  | 'paperclip'
  | 'pencil'
  | 'phone'
  | 'plus'
  | 'refresh'
  | 'search'
  | 'send'
  | 'shield'
  | 'sparkles'
  | 'star'
  | 'store'
  | 'trash'
  | 'type'
  | 'user';

/**
 * SF-Symbols-style outlines on a 24 × 24 grid: 1.75 stroke, round caps and
 * joins, no fills. Hand-drawn so weight and optical size stay uniform — an icon
 * font cannot be caught half-loaded and there is no `@font-face` to 404.
 */
const ICON_PATHS: Record<IconName, readonly string[]> = {
  alert: ['M12 4.6 21 19.4H3L12 4.6Z', 'M12 10v4', 'M12 17v.01'],
  bell: [
    'M18 9a6 6 0 1 0-12 0c0 4.4-1.9 6-1.9 6h15.8S18 13.4 18 9Z',
    'M9.9 19a2.2 2.2 0 0 0 4.2 0'
  ],
  briefcase: [
    'M5.5 8.5h13A1.5 1.5 0 0 1 20 10v8a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18v-8a1.5 1.5 0 0 1 1.5-1.5Z',
    'M9 8.5V6.8A1.8 1.8 0 0 1 10.8 5h2.4A1.8 1.8 0 0 1 15 6.8v1.7',
    'M4 12.5h16'
  ],
  calendar: [
    'M6.5 5.5h11A2 2 0 0 1 19.5 7.5v10a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-10a2 2 0 0 1 2-2Z',
    'M8 3.5v4',
    'M16 3.5v4',
    'M4.5 10.5h15'
  ],
  card: [
    'M5.5 6.5h13A2.5 2.5 0 0 1 21 9v6a2.5 2.5 0 0 1-2.5 2.5h-13A2.5 2.5 0 0 1 3 15V9a2.5 2.5 0 0 1 2.5-2.5Z',
    'M3 10.5h18'
  ],
  check: ['M5 12.8l4.2 4.2L19 7.4'],
  'chevron-down': ['M6 9.5 12 15.5 18 9.5'],
  'chevron-end': ['M14.5 5.5 8 12l6.5 6.5'],
  'chevron-start': ['M9.5 5.5 16 12l-6.5 6.5'],
  clock: ['M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z', 'M12 7.5V12l3.2 1.9'],
  close: ['M6.5 6.5 17.5 17.5', 'M17.5 6.5 6.5 17.5'],
  download: ['M12 4v11', 'M7.5 10.5 12 15l4.5-4.5', 'M5 19.5h14'],
  eye: [
    'M2.8 12S6.4 5.8 12 5.8 21.2 12 21.2 12 17.6 18.2 12 18.2 2.8 12 2.8 12Z',
    'M12 9.3a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4Z'
  ],
  'eye-off': [
    'M2.8 12S6.4 5.8 12 5.8 21.2 12 21.2 12 17.6 18.2 12 18.2 2.8 12 2.8 12Z',
    'M12 9.3a2.7 2.7 0 1 0 0 5.4 2.7 2.7 0 0 0 0-5.4Z',
    'M4.5 4.5 19.5 19.5'
  ],
  grid: [
    'M5 4.5h4.5a1 1 0 0 1 1 1v4.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1Z',
    'M15 4.5h4.5a1 1 0 0 1 1 1v4.5a1 1 0 0 1-1 1H15a1 1 0 0 1-1-1V5.5a1 1 0 0 1 1-1Z',
    'M5 14h4.5a1 1 0 0 1 1 1v4.5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V15a1 1 0 0 1 1-1Z',
    'M15 14h4.5a1 1 0 0 1 1 1v4.5a1 1 0 0 1-1 1H15a1 1 0 0 1-1-1V15a1 1 0 0 1 1-1Z'
  ],
  home: ['M4 10.8 12 4.2l8 6.6V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-8.2Z', 'M9.5 20v-5.2h5V20'],
  image: [
    'M5.5 5.5h13A1.5 1.5 0 0 1 20 7v10a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 17V7a1.5 1.5 0 0 1 1.5-1.5Z',
    'M8.5 10.5a1.2 1.2 0 1 0 0-2.4 1.2 1.2 0 0 0 0 2.4Z',
    'M4.5 16.5 9 12l4 4 2.5-2.5 4 4'
  ],
  inbox: [
    'M4 13.5h4.2l1.5 2.8h4.6l1.5-2.8H20',
    'M4 13.5 6.6 5h10.8L20 13.5V19a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-5.5Z'
  ],
  info: ['M12 3.5a8.5 8.5 0 1 0 0 17 8.5 8.5 0 0 0 0-17Z', 'M12 11v5.2', 'M12 7.9v.01'],
  layers: ['M12 3.8 4 8.2l8 4.4 8-4.4-8-4.4Z', 'M4 12.2 12 16.6l8-4.4', 'M4 16.2 12 20.6l8-4.4'],
  link: [
    'M10.2 13.8a4 4 0 0 0 5.7 0l3.2-3.2a4 4 0 0 0-5.7-5.7l-1.4 1.4',
    'M13.8 10.2a4 4 0 0 0-5.7 0l-3.2 3.2a4 4 0 0 0 5.7 5.7l1.4-1.4'
  ],
  lock: [
    'M6.5 10.5h11a1 1 0 0 1 1 1v7a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1v-7a1 1 0 0 1 1-1Z',
    'M8.8 10.5V8a3.2 3.2 0 0 1 6.4 0v2.5'
  ],
  logout: [
    'M11 4.5H6.5a2 2 0 0 0-2 2v11a2 2 0 0 0 2 2H11',
    'M9.5 12h10.5',
    'M16.5 8.5 20 12l-3.5 3.5'
  ],
  menu: ['M4 7h16', 'M4 12h16', 'M4 17h16'],
  'map-pin': [
    'M12 20.5s7-5.6 7-10.8A7 7 0 1 0 5 9.7c0 5.2 7 10.8 7 10.8Z',
    'M12 12.2a2.6 2.6 0 1 0 0-5.2 2.6 2.6 0 0 0 0 5.2Z'
  ],
  message: [
    'M20 11.6a7 7 0 0 1-7 7H9.4L4.5 21.5v-4.1A7 7 0 0 1 4 11.6a7 7 0 0 1 7-7h2a7 7 0 0 1 7 7Z'
  ],
  minus: ['M6.5 12h11'],
  monitor: [
    'M4 6.5A1.5 1.5 0 0 1 5.5 5h13A1.5 1.5 0 0 1 20 6.5v7a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 13.5z',
    'M12 15v3.5',
    'M9 18.5h6'
  ],
  pencil: ['M4.5 19.5h4L19 9a2.1 2.1 0 0 0-3-3L4.5 15.5v4Z', 'M14.5 7.5 17.5 10.5'],
  paperclip: [
    'M20 11.5 12.2 19.3a4.5 4.5 0 0 1-6.4-6.4l8.4-8.4a3 3 0 0 1 4.2 4.2l-8.1 8.1a1.5 1.5 0 0 1-2.1-2.1l7.4-7.4'
  ],
  palette: [
    'M12 3.6a8.4 8.4 0 1 0 0 16.8c1.2 0 2-.9 2-2 0-1.5 1.1-2.4 2.8-2.4h1.1a2.9 2.9 0 0 0 2.9-2.9A8.4 8.4 0 0 0 12 3.6Z',
    'M8.4 9.4v.01',
    'M8.4 13.4v.01',
    'M12 7.4v.01',
    'M15.4 9.4v.01'
  ],
  phone: [
    'M8 3.5h8a2 2 0 0 1 2 2v13a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2Z',
    'M10.5 17.8h3'
  ],
  plus: ['M12 5.5v13', 'M5.5 12h13'],
  refresh: ['M19.5 12a7.5 7.5 0 1 1-2.4-5.5', 'M19.5 4.5v4.4h-4.4'],
  search: ['M11 4.5a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13Z', 'M15.8 15.8 20 20'],
  // RTL-oriented paper plane: the nose points to the inline end (left).
  send: ['M3.5 12 20 4.5l-3.4 7.5L20 19.5 3.5 12Z', 'M7 12h13'],
  shield: [
    'M12 3.8 5 6.4v5.2c0 4.3 2.9 7.4 7 8.6 4.1-1.2 7-4.3 7-8.6V6.4L12 3.8Z',
    'M9.2 12.2 11.3 14.3 15 10.3'
  ],
  sparkles: [
    'M11.5 4 13 8.3 17.3 9.8 13 11.3 11.5 15.6 10 11.3 5.7 9.8 10 8.3 11.5 4Z',
    'M18 15.2l.7 1.9 1.9.7-1.9.7-.7 1.9-.7-1.9-1.9-.7 1.9-.7.7-1.9Z'
  ],
  trash: [
    'M5 7.5h14',
    'M9.5 7.5V5.8A1.3 1.3 0 0 1 10.8 4.5h2.4a1.3 1.3 0 0 1 1.3 1.3v1.7',
    'M6.8 7.5 7.6 19a1.6 1.6 0 0 0 1.6 1.5h5.6a1.6 1.6 0 0 0 1.6-1.5l.8-11.5',
    'M10.5 11v5.5',
    'M13.5 11v5.5'
  ],
  star: ['M12 4.3l2.5 5.1 5.6.8-4 3.9.9 5.6-5-2.6-5 2.6.9-5.6-4-3.9 5.6-.8L12 4.3Z'],
  store: [
    'M4.5 9.5V19a1 1 0 0 0 1 1h13a1 1 0 0 0 1-1V9.5',
    'M3.5 9.5 5.4 4.5h13.2l1.9 5H3.5Z',
    'M9.5 20v-4.5h5V20'
  ],
  type: [
    'M4 19.5 9.6 5 15.2 19.5',
    'M6.2 15.2h6.8',
    'M17.6 19.5v-8.6',
    'M20.6 19.5v-4a3 3 0 0 0-3-3h-2.2'
  ],
  user: [
    'M12 4.5a3.6 3.6 0 1 0 0 7.2 3.6 3.6 0 0 0 0-7.2Z',
    'M4.8 20a7.2 7.2 0 0 1 14.4 0'
  ]
};

/**
 * One crisp outline icon — skill `ios-modern-persian-ui-craft` §2.
 *
 * Decorative by contract: it is always `aria-hidden`, because an icon never
 * carries meaning alone (§19.4 #20). Size is the host's font size, so `size`
 * scales the 1em box without a second stylesheet per call site.
 */
@Component({
  selector: 'app-icon',
  standalone: true,
  template: `
    <svg
      class="app-icon__glyph"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      stroke-width="1.75"
      stroke-linecap="round"
      stroke-linejoin="round"
      focusable="false"
      aria-hidden="true"
    >
      @for (path of paths(); track $index) {
        <path [attr.d]="path" />
      }
    </svg>
  `,
  styleUrl: './icon.css',
  changeDetection: ChangeDetectionStrategy.OnPush,
  host: {
    '[style.font-size.px]': 'size()',
    // Read-only hook for tests and debugging; never used for styling.
    '[attr.data-icon]': 'name()'
  }
})
export class Icon {
  readonly name = input.required<IconName>();
  /** Rendered box in CSS px; the glyph is drawn in a 24 × 24 viewBox. */
  readonly size = input(20);

  protected readonly paths = computed(() => ICON_PATHS[this.name()] ?? []);
}
