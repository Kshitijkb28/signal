/** "https://www.linkedin.com/in/x/" → "linkedin.com/in/x" (the href itself stays untouched). */
export function prettyUrl(href: string): string {
  return href.replace(/^https?:\/\//, "").replace(/^www\./, "").replace(/\/$/, "");
}
