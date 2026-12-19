import { Params } from '@angular/router';

export interface LandingCta {
  readonly label: string;
  readonly link: string;
  readonly queryParams: Params | null;
}

export interface LandingSecondaryLink {
  readonly label: string;
  readonly link: string;
}
