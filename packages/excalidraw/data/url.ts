import { sanitizeUrl } from "@braintree/sanitize-url";
import { RE_IFRAME, RE_IFRAME_REGEX } from "../element/embeddable";

export const normalizeLink = (link: string) => {
  link = link.trim();
  if (!link) {
    return link;
  }

  if (link.startsWith(RE_IFRAME)) {
    const match = link.match(RE_IFRAME_REGEX);
    const src = match![1] || match![2];
    return src;
  }
  return sanitizeUrl(link);
};

export const isLocalLink = (link: string | null) => {
  return !!(link?.includes(location.origin) || link?.startsWith("/"));
};

/**
 * Returns URL sanitized and safe for usage in places such as
 * iframe's src attribute or <a> href attributes.
 */
export const toValidURL = (link: string) => {
  link = normalizeLink(link);

  // make relative links into fully-qualified urls
  if (link.startsWith("/")) {
    return `${location.origin}${link}`;
  }

  try {
    new URL(link);
  } catch {
    // if link does not parse as URL, assume invalid and return blank page
    return "about:blank";
  }

  return link;
};
