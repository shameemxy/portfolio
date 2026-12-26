import type { Metadata } from 'next';

export const SITE_URL = 'https://shameemxy.vercel.app';
export const SITE_NAME = 'Shameem Muhammed';
export const SITE_TITLE = 'Shameem Muhammed | Software Builder';
export const SITE_DESCRIPTION =
  'Shameem Muhammed is a computer science student at P.A. College of Engineering, Mangaluru, building AI-powered applications, software products and safety systems.';

const SHARE_IMAGE = {
  url: '/brand/og-image.png',
  width: 1200,
  height: 630,
  alt: 'Shameem Muhammed, software builder',
};

// Next.js replaces (does not merge) openGraph and twitter objects between
// layout and page, so every page builds the complete set here.
export function buildMetadata(path: string, title: string, description: string): Metadata {
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      title,
      description,
      url: path,
      siteName: SITE_NAME,
      images: [SHARE_IMAGE],
      locale: 'en_US',
      type: 'website',
    },
    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [SHARE_IMAGE],
    },
  };
}

export const personJsonLd = {
  '@context': 'https://schema.org',
  '@type': 'Person',
  name: SITE_NAME,
  alternateName: 'Shameem',
  url: SITE_URL,
  description: SITE_DESCRIPTION,
  affiliation: {
    '@type': 'CollegeOrUniversity',
    name: 'P.A. College of Engineering',
    address: { '@type': 'PostalAddress', addressLocality: 'Mangaluru', addressCountry: 'IN' },
  },
  knowsAbout: ['Software development', 'AI-powered applications', 'Next.js', 'React', 'TypeScript', 'Safety systems'],
  sameAs: ['https://github.com/shameemxy'],
};
