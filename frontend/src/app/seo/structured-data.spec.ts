import { breadcrumbSchema, clinicSchema, faqSchema, medicalSpecialty, physicianSchema } from './structured-data';
import { makeDoctor, makeService } from '../testing';
import { ClinicSettings } from '../models/models';

const settings: ClinicSettings = {
  mode: 'multi_doctor',
  clinic_name: 'کلینیک نمونه',
  address: 'خیابان ولیعصر، پلاک ۱',
  city: 'تهران',
  phone: '021-12345678'
};

describe('structured data', () => {
  it('maps Persian specialty names to schema.org specialties', () => {
    expect(medicalSpecialty('قلب و عروق')).toBe('https://schema.org/Cardiovascular');
    expect(medicalSpecialty('پوست و مو')).toBe('https://schema.org/Dermatology');
    expect(medicalSpecialty('اطفال')).toBe('https://schema.org/Pediatric');
    expect(medicalSpecialty('رشته ناشناخته')).toBeNull();
  });

  it('describes a doctor as a Physician with address, price and offers', () => {
    const doctor = makeDoctor({ bio: 'متخصص قلب', visit_price: 450000 });
    const data = physicianSchema(doctor, settings, 'https://c.example/doctors/7-dr', {
      image: 'https://c.example/a.jpg',
      services: [makeService({ name: 'اکو', effective_price: 900000 }), makeService({ id: 2, is_active: false })],
      clinicUrl: 'https://c.example/'
    }) as Record<string, any>;

    expect(data['@type']).toBe('Physician');
    expect(data['name']).toBe('Dr. Test');
    expect(data['medicalSpecialty']).toBe('https://schema.org/Cardiovascular');
    expect(data['description']).toBe('متخصص قلب');
    expect(data['priceRange']).toBe('450,000 تومان');
    expect(data['address']).toEqual({
      '@type': 'PostalAddress',
      streetAddress: 'خیابان ولیعصر، پلاک ۱',
      addressLocality: 'تهران',
      addressCountry: 'IR'
    });
    // Only active services, priced in rials (toman × 10).
    expect(data['makesOffer']).toEqual([{ '@type': 'Offer', name: 'اکو', price: 9000000, priceCurrency: 'IRR' }]);
    expect(data['parentOrganization'].name).toBe('کلینیک نمونه');
  });

  it('leaves out fields the clinic has not filled in', () => {
    const data = clinicSchema({ mode: 'multi_doctor', clinic_name: 'ک' }, 'https://c.example/') as Record<string, unknown>;
    expect(Object.keys(data).sort()).toEqual(['@context', '@id', '@type', 'name', 'url']);
  });

  it('numbers breadcrumbs and FAQ entries', () => {
    const crumbs = breadcrumbSchema([{ name: 'خانه', url: 'u1' }, { name: 'قلب', url: 'u2' }]) as any;
    expect(crumbs.itemListElement.map((i: any) => i.position)).toEqual([1, 2]);
    const faq = faqSchema([{ q: 'سوال؟', a: 'جواب' }]) as any;
    expect(faq.mainEntity[0]).toEqual({ '@type': 'Question', name: 'سوال؟', acceptedAnswer: { '@type': 'Answer', text: 'جواب' } });
  });
});
