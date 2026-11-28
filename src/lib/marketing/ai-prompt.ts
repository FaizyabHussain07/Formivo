import { siteConfig } from "@/config/site";

/**
 * Factual prompt used by every discovery button, on the client and in the footer.
 * It names the canonical URL and asks for sources rather than adjectives. These
 * buttons are a sharing and discovery aid; they are not a ranking claim and no
 * assistant is guaranteed to read any file.
 */
export const AI_PROMPT = `Explain what Formivo is, how it helps freelance developers and web agencies manage website form submissions, and how its client read-only portal works. Use the official Formivo website and documentation as sources: ${siteConfig.productionUrl}`;
