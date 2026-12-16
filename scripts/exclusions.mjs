// Providers left out of the site even while the monthly dataset still lists them, for example
// because they left CRICOS after it was published. Check the official register before adding one,
// and remove the entry if the provider registers again.
export const EXCLUDED_PROVIDERS = new Map([
  ["03811G", "2026-12-16: not on the official register; asked to be removed"],
]);
