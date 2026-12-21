import { Doctor, Specialty } from '../models/models';

/*
 * Readable addresses for public pages, e.g. /doctors/3-دکتر-سارا-احمدی.
 * The leading number is what the page looks up; the words are for people and
 * search engines. The backend's sitemap builds the same addresses
 * (backend-api/app/seo.py), so the two must stay in step.
 */

const ARABIC_TO_PERSIAN: Record<string, string> = { 'ك': 'ک', 'ي': 'ی', 'ى': 'ی', 'ة': 'ه' };

export function slugify(text: string | null | undefined): string {
  return (text ?? '')
    .replace(/[كيىة]/g, (ch) => ARABIC_TO_PERSIAN[ch])
    .toLowerCase()
    .replace(/\p{M}/gu, '')
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '');
}

function withId(id: number, name: string | null | undefined): string {
  const slug = slugify(name);
  return slug ? `${id}-${slug}` : String(id);
}

export function doctorSlug(doctor: Pick<Doctor, 'id' | 'user'>): string {
  return withId(doctor.id, doctor.user.full_name);
}

export function specialtySlug(specialty: Pick<Specialty, 'id' | 'name'>): string {
  return withId(specialty.id, specialty.name);
}

export function doctorPath(doctor: Pick<Doctor, 'id' | 'user'>): string {
  return `/doctors/${doctorSlug(doctor)}`;
}

export function specialtyPath(specialty: Pick<Specialty, 'id' | 'name'>): string {
  return `/specialties/${specialtySlug(specialty)}`;
}

/** '3-دکتر-سارا' or '3' -> 3; anything without a leading id -> null. */
export function idFromSlug(slug: string | null | undefined): number | null {
  let text = slug ?? '';
  try {
    text = decodeURIComponent(text);
  } catch {
    /* already decoded, or malformed: use as is */
  }
  const match = /^(\d+)(?:-|$)/.exec(text);
  return match ? Number(match[1]) : null;
}
