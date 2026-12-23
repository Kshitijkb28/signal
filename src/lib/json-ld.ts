/**
 * JSON for a `<script type="application/ld+json">`: every `<` is written as its JSON escape (backslash, u003c), so no value
 * (company names and roles are editable) can close the script element. Same JSON when parsed
 * (node_modules/next/dist/docs/01-app/02-guides/json-ld.md).
 */
export function jsonLd(data: unknown): string {
  return JSON.stringify(data).replace(/</g, "\\u003c");
}

/** The address from the city and the "Gurugram, India" line: the country is what follows its last comma, if there is one. */
export function postalAddress(city: string, location: string) {
  const comma = location.lastIndexOf(",");
  const country = comma < 0 ? "" : location.slice(comma + 1).trim();
  return { "@type": "PostalAddress", addressLocality: city, ...(country ? { addressCountry: country } : {}) };
}
