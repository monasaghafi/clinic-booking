/** Builds the patient booking page URL with optional preselections. */
export function bookingUrl(
  doctorId: number,
  pick: { service?: number | null; date?: string | null; slot?: string | null } = {}
): string {
  const params = new URLSearchParams();
  if (pick.service) params.set('service', String(pick.service));
  if (pick.date) params.set('date', pick.date);
  if (pick.slot) params.set('slot', pick.slot);
  const query = params.toString();
  return `/patient/doctors/${doctorId}${query ? `?${query}` : ''}`;
}
