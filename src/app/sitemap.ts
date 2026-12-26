import type { MetadataRoute } from 'next';
import { projects } from '@/data/projects';
import { SITE_URL } from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  const paths = ['/', '/achievements', ...projects.map((p) => `/work/${p.slug}`)];
  return paths.map((path) => ({ url: new URL(path, SITE_URL).toString() }));
}
