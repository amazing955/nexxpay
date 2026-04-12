/**
 * Generates sitemap.xml and robots.txt into public/ at build time.
 * Reads the base URL from VITE_SITE_URL env var, REPLIT_DOMAINS, or falls back to localhost.
 */
import { writeFileSync } from "fs";
import { resolve, dirname } from "path";
import { fileURLToPath } from "url";

const __dirname = dirname(fileURLToPath(import.meta.url));
const publicDir = resolve(__dirname, "../public");

function getSiteUrl() {
  if (process.env.VITE_SITE_URL) return process.env.VITE_SITE_URL.replace(/\/$/, "");
  if (process.env.REPLIT_DOMAINS) {
    // REPLIT_DOMAINS is the dev domain; use it, or derive a prod URL if REPLIT_DEPLOYMENT is set
    const domains = process.env.REPLIT_DOMAINS.split(",")[0].trim();
    return `https://${domains}`;
  }
  return "http://localhost:3000";
}

const base = getSiteUrl();
const today = new Date().toISOString().split("T")[0];

const sitemap = `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
  <url>
    <loc>${base}/</loc>
    <changefreq>daily</changefreq>
    <priority>1.0</priority>
    <lastmod>${today}</lastmod>
  </url>
  <url>
    <loc>${base}/login</loc>
    <changefreq>monthly</changefreq>
    <priority>0.5</priority>
    <lastmod>${today}</lastmod>
  </url>
</urlset>`;

const robots = `User-agent: *
Allow: /
Disallow: /admin
Disallow: /agent
Disallow: /seller
Disallow: /school

Sitemap: ${base}/sitemap.xml
`;

writeFileSync(resolve(publicDir, "sitemap.xml"), sitemap, "utf8");
writeFileSync(resolve(publicDir, "robots.txt"), robots, "utf8");

console.log(`Generated sitemap.xml and robots.txt for: ${base}`);
