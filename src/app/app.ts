import { Component } from '@angular/core';
import { RouterOutlet } from '@angular/router';

import { Snackbar } from './shared/ui/snackbar/snackbar';

/**
 * Root — the router outlet plus the one app-wide snackbar host (§6.2).
 *
 * The document title is owned by `AppTitleStrategy` and the static fallback in
 * `index.html`; this component holds no product name of its own.
 */
@Component({
  selector: 'app-root',
  imports: [RouterOutlet, Snackbar],
  templateUrl: './app.html',
  styleUrl: './app.css'
})
export class App {}
