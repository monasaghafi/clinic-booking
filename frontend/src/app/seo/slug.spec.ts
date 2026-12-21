import { doctorPath, idFromSlug, slugify, specialtyPath } from './slug';
import { makeDoctor } from '../testing';

describe('readable public addresses', () => {
  // Same cases as backend-api/tests/test_seo.py: the sitemap and the app must agree.
  it('slugifies Persian names the same way the backend does', () => {
    expect(slugify('دکتر سارا احمدی')).toBe('دکتر-سارا-احمدی');
    expect(slugify('دندان\u200cپزشكي (عمومی)')).toBe('دندان-پزشکی-عمومی');
    expect(slugify('قلبِ  کودکان')).toBe('قلب-کودکان');
    expect(slugify("Dr. John O'Neil")).toBe('dr-john-o-neil');
    expect(slugify('  ')).toBe('');
  });

  it('builds doctor and specialty paths led by the id', () => {
    const doctor = makeDoctor({ id: 3, user: { ...makeDoctor().user, full_name: 'دکتر سارا احمدی' } });
    expect(doctorPath(doctor)).toBe('/doctors/3-دکتر-سارا-احمدی');
    expect(specialtyPath({ id: 5, name: 'قلب و عروق' })).toBe('/specialties/5-قلب-و-عروق');
    expect(specialtyPath({ id: 5, name: '؟' })).toBe('/specialties/5');
  });

  it('reads the id back from a slug, encoded or not, and old numeric links', () => {
    expect(idFromSlug('3-دکتر-سارا')).toBe(3);
    expect(idFromSlug(encodeURIComponent('12-قلب'))).toBe(12);
    expect(idFromSlug('7')).toBe(7);
    expect(idFromSlug('abc')).toBeNull();
    expect(idFromSlug('3abc')).toBeNull();
    expect(idFromSlug(undefined)).toBeNull();
  });
});
