import { ClinicSettings, Doctor, Service } from '../models/models';

/*
 * Schema.org data (JSON-LD) for the public pages, so search results can show
 * the clinic's address and phone, each doctor's specialty and prices, and the
 * page's place in the site. URLs passed in must already be absolute.
 */

const CONTEXT = 'https://schema.org';

/** Persian specialty words -> schema.org MedicalSpecialty values. */
const SPECIALTY_KEYWORDS: [RegExp, string][] = [
  [/قلب|عروق/, 'Cardiovascular'],
  [/پوست|زیبایی/, 'Dermatology'],
  [/کودک|اطفال/, 'Pediatric'],
  [/زنان|زایمان/, 'Gynecologic'],
  [/دندان/, 'Dentistry'],
  [/چشم/, 'Optometric'],
  [/ارتوپد|استخوان/, 'Musculoskeletal'],
  [/مغز|اعصاب|نورولوژ/, 'Neurologic'],
  [/گوش|حلق|بینی/, 'Otolaryngologic'],
  [/روان/, 'Psychiatric'],
  [/گوارش/, 'Gastroenterologic'],
  [/غدد|دیابت/, 'Endocrine'],
  [/کلیه/, 'Renal'],
  [/ریه/, 'Pulmonary'],
  [/ارولوژ|مجاری ادرار/, 'Urologic'],
  [/تغذیه/, 'DietNutrition'],
  [/فیزیوتراپی/, 'Physiotherapy'],
  [/جراح/, 'Surgical'],
  [/عمومی/, 'PrimaryCare']
];

export function medicalSpecialty(name: string): string | null {
  const match = SPECIALTY_KEYWORDS.find(([re]) => re.test(name));
  return match ? `${CONTEXT}/${match[1]}` : null;
}

function postalAddress(settings: ClinicSettings): object | undefined {
  if (!settings.address && !settings.city) return undefined;
  return {
    '@type': 'PostalAddress',
    ...(settings.address ? { streetAddress: settings.address } : {}),
    ...(settings.city ? { addressLocality: settings.city } : {}),
    addressCountry: 'IR'
  };
}

/** Drops keys whose value is undefined, null or '' so the output stays clean. */
function compact<T extends object>(value: T): T {
  return Object.fromEntries(
    Object.entries(value).filter(([, v]) => v !== undefined && v !== null && v !== '')
  ) as T;
}

export function clinicSchema(settings: ClinicSettings, url: string, doctors: { name: string; url: string }[] = []): object {
  return compact({
    '@context': CONTEXT,
    '@type': 'MedicalClinic',
    '@id': `${url}#clinic`,
    name: settings.clinic_name,
    url,
    description: settings.tagline || settings.about,
    telephone: settings.phone,
    address: postalAddress(settings),
    employee: doctors.length
      ? doctors.map((d) => ({ '@type': 'Physician', name: d.name, url: d.url }))
      : undefined
  });
}

export function physicianSchema(
  doctor: Doctor,
  settings: ClinicSettings,
  url: string,
  options: { image?: string | null; services?: Service[]; clinicUrl?: string } = {}
): object {
  const specialty = medicalSpecialty(doctor.specialty.name);
  const services = (options.services ?? []).filter((s) => s.is_active);
  return compact({
    '@context': CONTEXT,
    '@type': 'Physician',
    '@id': `${url}#physician`,
    name: doctor.user.full_name,
    url,
    image: options.image,
    description: doctor.bio,
    medicalSpecialty: specialty,
    knowsAbout: doctor.specialty.name,
    // Prices are stored in toman; schema.org wants an ISO currency (IRR = 10 rials per toman).
    priceRange: doctor.visit_price ? `${doctor.visit_price.toLocaleString('en-US')} تومان` : undefined,
    telephone: settings.phone,
    address: postalAddress(settings),
    isAcceptingNewPatients: true,
    parentOrganization: options.clinicUrl
      ? { '@type': 'MedicalClinic', name: settings.clinic_name, url: options.clinicUrl }
      : undefined,
    makesOffer: services.length
      ? services.map((s) =>
          compact({
            '@type': 'Offer',
            name: s.name,
            description: s.description,
            price: s.effective_price * 10,
            priceCurrency: 'IRR'
          })
        )
      : undefined
  });
}

export function breadcrumbSchema(items: { name: string; url: string }[]): object {
  return {
    '@context': CONTEXT,
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, item: item.url }))
  };
}

export function itemListSchema(name: string, items: { name: string; url: string }[]): object {
  return {
    '@context': CONTEXT,
    '@type': 'ItemList',
    name,
    itemListElement: items.map((item, i) => ({ '@type': 'ListItem', position: i + 1, name: item.name, url: item.url }))
  };
}

export function faqSchema(faqs: { q: string; a: string }[]): object {
  return {
    '@context': CONTEXT,
    '@type': 'FAQPage',
    mainEntity: faqs.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } }))
  };
}
