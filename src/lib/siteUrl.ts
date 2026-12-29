/** AURA's public address. Links people share should always point here, never at a hosting preview URL. */
export const SITE_URL = "https://auramax.space";

export function shareUrl(path: string) {
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/** The app's own hosting address, with no outside proxy in front: background calls that stay open for minutes go here. */
export const HOSTING_URL = "https://project--c7cc3321-d8bf-46f7-bf24-94919ee43db4.lovable.app";
