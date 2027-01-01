import type { Metadata, Viewport } from "next";
import { Archivo, Martian_Mono } from "next/font/google";
import "./globals.css";
import { SITE, allSkills, links, profile } from "@/data/resume";
import { jsonLd, postalAddress } from "@/lib/json-ld";
import { PRE_PAINT_SCRIPT, THEME_COLORS } from "@/lib/theme";
import { EditEntry } from "@/components/editor/EditEntry";
import { Providers } from "@/components/providers/Providers";
import { SkipLink } from "@/components/nav/SkipLink";
import { Readout } from "@/components/nav/Readout";
import { Controls } from "@/components/nav/Controls";
import { BoardMenu } from "@/components/nav/BoardMenu";
import { Board } from "@/components/board/Board";
import { Cursor } from "@/components/ui/Cursor";

const archivo = Archivo({
  subsets: ["latin"],
  weight: "variable",
  axes: ["wdth"],
  display: "swap",
  variable: "--font-archivo",
  preload: true,
});

const martian = Martian_Mono({
  subsets: ["latin"],
  weight: "variable",
  axes: ["wdth"],
  display: "swap",
  variable: "--font-martian",
  preload: true,
});

export const metadata: Metadata = {
  // the origin alone: Next puts the base path ("/signal" on GitHub Pages) before the share image by itself
  metadataBase: new URL(new URL(SITE.url).origin),
  title: { default: SITE.title, template: `%s — ${profile.name}` },
  description: SITE.description,
  keywords: [...SITE.keywords],
  authors: [{ name: profile.name, url: SITE.url }],
  creator: profile.name,
  alternates: { canonical: `${SITE.url}/` },
  openGraph: {
    type: "website",
    url: `${SITE.url}/`,
    title: SITE.title,
    description: SITE.description,
    siteName: profile.name,
    locale: "en_IN",
  },
  twitter: { card: "summary_large_image", title: SITE.title, description: SITE.description },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: THEME_COLORS.day,
};

const personJsonLd = {
  "@context": "https://schema.org",
  "@type": "Person",
  name: profile.name,
  jobTitle: profile.role,
  email: `mailto:${profile.email}`,
  ...(profile.phoneHref ? { telephone: profile.phoneHref.replace("tel:", "") } : {}),
  url: SITE.url,
  address: postalAddress(profile.city, profile.location),
  sameAs: [links.github.href, links.linkedin.href, links.site.href],
  knowsAbout: allSkills,
  ...(profile.latest.current
    ? { worksFor: { "@type": "Organization", name: profile.latest.company, ...(profile.latest.href ? { url: profile.latest.href } : {}) } }
    : {}),
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning className={`${archivo.variable} ${martian.variable}`}>
      <body>
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_SCRIPT }} />
        <Providers>
          <SkipLink />
          <header className="site-header">
            <Readout />
            <Controls />
          </header>
          {children}
          <BoardMenu />
          <Board />
          {/* nothing for visitors: the owner's Edit button, once signed in (`?edit`) */}
          <EditEntry className="btn edit-entry" />
          <Cursor />
        </Providers>
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(personJsonLd) }} />
      </body>
    </html>
  );
}
