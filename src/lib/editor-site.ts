/**
 * What differs between the three portfolio sites that carry the in-page editor (kshitijkb28.github.io, /heavy and
 * /signal). They are pages of one github.io origin and so share its browser storage: drafts are kept per site, the
 * sign-in once for all three.
 */
export const EDITOR_SITE = {
  /** prefixes what this site stores in the browser */
  id: "signal",
  /** where Publish commits when the build does not say (`NEXT_PUBLIC_CONTENT_REPO`) */
  repo: "Kshitijkb28/signal",
} as const;

/** The repositories to give the token, so signing in on one site signs in on the others. */
export const EDITOR_REPOS = ["kshitijkb28.github.io", "heavy", "signal"] as const;

/**
 * GitHub's "new fine-grained token" page with the name, expiry and permissions filled in (the repositories cannot be:
 * docs.github.com → "Pre-filling fine-grained personal access token details using URL parameters").
 */
export const NEW_TOKEN_URL = `https://github.com/settings/personal-access-tokens/new?${new URLSearchParams({
  name: "Portfolio editor",
  description: "Publishes edits made on my portfolio sites",
  expires_in: "90",
  contents: "write",
  actions: "read",
})}`;
