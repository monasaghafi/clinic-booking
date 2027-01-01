import { ActivatedRoute } from '@angular/router';

/** The visit time a visitor picked before signing in, read from ?returnUrl=…&slot=…, or null. */
export function pickedTimeFrom(route: ActivatedRoute): string | null {
  const returnUrl = route.snapshot.queryParamMap.get('returnUrl') ?? '';
  const query = returnUrl.split('?')[1];
  const slot = query ? new URLSearchParams(query).get('slot') : null;
  return slot && !Number.isNaN(Date.parse(slot)) ? slot : null;
}
