// Single source of truth for plans. Imported by both the browser and the Worker.
export const FREE_MAX_PAGES = 5;

export const PLANS = [
  {
    id: 'solo',
    name: 'Solo',
    priceUsd: 29,
    pages: 250,
    tagline: 'For founders and in-house marketers',
    features: [
      'Up to 250 pages per audit',
      'Every technical check & fix guidance',
      'CSV, JSON and print-ready reports',
      'Unlimited audits, lifetime license',
      'Lifetime updates to v1',
    ],
  },
  {
    id: 'agency',
    name: 'Agency',
    priceUsd: 79,
    pages: 1000,
    tagline: 'For freelancers and small agencies',
    badge: 'Best value',
    features: [
      'Everything in Solo',
      'Up to 1,000 pages per audit',
      'White-label client reports',
      'Commercial client work allowed',
      'Priority support',
    ],
  },
];

export function getPlan(id) {
  return PLANS.find((plan) => plan.id === id) || null;
}
