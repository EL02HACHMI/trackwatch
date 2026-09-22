import { Injectable } from "@nestjs/common";
import * as cheerio from "cheerio";
import { TrackWatchError, assertPublicHttpUrl } from "@trackwatch/shared";

export type Candidate = {
  label: string;
  value: string;
  valueType: "TEXT" | "PRICE" | "NUMBER" | "RATING" | "AVAILABILITY";
  selector: string;
};

const maxBytes = 2 * 1024 * 1024;
const maxRedirects = 3;

@Injectable()
export class AnalysisService {
  async analyze(rawUrl: string) {
    const url = await assertPublicHttpUrl(rawUrl);
    const html = await fetchPublicHtml(url);
    const candidates = detectCandidates(html);
    return {
      url: url.toString(),
      candidates
    };
  }
}

export async function fetchPublicHtml(initialUrl: URL): Promise<string> {
  let currentUrl = initialUrl;

  for (let redirect = 0; redirect <= maxRedirects; redirect += 1) {
    await assertPublicHttpUrl(currentUrl.toString());
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10_000);

    try {
      const response = await fetch(currentUrl, {
        redirect: "manual",
        signal: controller.signal,
        headers: {
          "user-agent": "TrackWatchBot/0.1 (+https://trackwatch.local/bot)",
          accept: "text/html,application/xhtml+xml"
        }
      });

      if ([301, 302, 303, 307, 308].includes(response.status)) {
        const location = response.headers.get("location");
        if (!location) {
          throw new TrackWatchError("REDIRECT_WITHOUT_LOCATION", "Redirect did not include a location", 502);
        }
        currentUrl = await assertPublicHttpUrl(new URL(location, currentUrl).toString());
        continue;
      }

      const contentType = response.headers.get("content-type") ?? "";
      if (!contentType.includes("text/html") && !contentType.includes("application/xhtml+xml")) {
        throw new TrackWatchError("UNSUPPORTED_CONTENT_TYPE", "Only HTML pages can be analyzed", 415);
      }

      if (!response.ok) {
        throw new TrackWatchError("FETCH_FAILED", `The page returned HTTP ${response.status}`, 502);
      }

      return await readLimitedText(response);
    } finally {
      clearTimeout(timeout);
    }
  }

  throw new TrackWatchError("TOO_MANY_REDIRECTS", "The page redirected too many times", 400);
}

async function readLimitedText(response: Response): Promise<string> {
  const reader = response.body?.getReader();
  if (!reader) {
    return "";
  }
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) {
      break;
    }
    total += value.byteLength;
    if (total > maxBytes) {
      throw new TrackWatchError("RESPONSE_TOO_LARGE", "The page is larger than the allowed limit", 413);
    }
    chunks.push(value);
  }
  return new TextDecoder().decode(Buffer.concat(chunks));
}

function detectCandidates(html: string): Candidate[] {
  const $ = cheerio.load(html);
  const candidates: Candidate[] = [];

  const title = normalize($("title").first().text());
  if (title) {
    candidates.push({ label: "Title", value: title, valueType: "TEXT", selector: "title" });
  }

  $("[itemprop='price'], [data-price], .price, [class*='price'], [id*='price']").slice(0, 8).each((_, element) => {
    const value = normalize($(element).text() || $(element).attr("content") || $(element).attr("data-price") || "");
    if (value) {
      candidates.push({ label: "Price", value, valueType: "PRICE", selector: selectorFor($, element) });
    }
  });

  $("body *").slice(0, 500).each((_, element) => {
    if (candidates.length >= 20) {
      return false;
    }
    const value = normalize($(element).clone().children().remove().end().text());
    if (!value || value.length > 160) {
      return;
    }
    if (/(available|in stock|disponible|rupture|out of stock)/i.test(value)) {
      candidates.push({ label: "Availability", value, valueType: "AVAILABILITY", selector: selectorFor($, element) });
      return;
    }
    if (/\d+[,.]?\d*\s*(€|\$|£|EUR|USD|GBP)/i.test(value)) {
      candidates.push({ label: "Price", value, valueType: "PRICE", selector: selectorFor($, element) });
      return;
    }
    if (/^\d+[,.]?\d*$/.test(value)) {
      candidates.push({ label: "Number", value, valueType: "NUMBER", selector: selectorFor($, element) });
    }
  });

  return dedupeCandidates(candidates).slice(0, 12);
}

function normalize(value: string) {
  return value.replace(/\s+/g, " ").trim();
}

function selectorFor($: cheerio.CheerioAPI, element: any) {
  const node = $(element);
  const id = node.attr("id");
  if (id) {
    return `#${cssEscape(id)}`;
  }
  const className = (node.attr("class") ?? "").split(/\s+/).filter(Boolean)[0];
  if (className) {
    return `${"tagName" in element ? element.tagName : "div"}.${cssEscape(className)}`;
  }
  return "tagName" in element ? element.tagName : "div";
}

function cssEscape(value: string) {
  return value.replace(/[^a-zA-Z0-9_-]/g, "\\$&");
}

function dedupeCandidates(candidates: Candidate[]) {
  const seen = new Set<string>();
  return candidates.filter((candidate) => {
    const key = `${candidate.label}:${candidate.value}:${candidate.selector}`;
    if (seen.has(key)) {
      return false;
    }
    seen.add(key);
    return true;
  });
}
