export interface FeedJob {
  title: string;
  company: string;
  description: string;
  applicationUrl?: string;
  location?: string;
}

function decode(value: string): string {
  return value
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/<[^>]+>/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/\s+/g, " ")
    .trim();
}

function tag(block: string, name: string): string {
  const match = block.match(new RegExp(`<${name}[^>]*>([\\s\\S]*?)</${name}>`, "i"));
  return match ? decode(match[1]) : "";
}

export function parseRss(xml: string, feedName: string): FeedJob[] {
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) ?? [];
  return blocks.flatMap((block) => {
    const title = tag(block, "title");
    const link = tag(block, "link") || tag(block, "guid");
    const description = tag(block, "description") || tag(block, "summary");
    if (!title) return [];
    const company = tag(block, "author") || tag(block, "source") || feedName;
    return [{
      title,
      company,
      description,
      applicationUrl: link.startsWith("http") ? link : undefined,
    }];
  });
}

export function parseJobJson(payload: unknown, feedName: string): FeedJob[] {
  const records = Array.isArray(payload)
    ? payload
    : payload && typeof payload === "object" && Array.isArray((payload as { jobs?: unknown }).jobs)
      ? (payload as { jobs: unknown[] }).jobs
      : [];

  return records.flatMap((record) => {
    if (!record || typeof record !== "object") return [];
    const item = record as Record<string, unknown>;
    const title = String(item.title ?? item.position ?? "").trim();
    const company = String(item.company ?? item.employer ?? feedName).trim();
    if (!title || !company) return [];
    const url = String(item.url ?? item.applicationUrl ?? item.link ?? "");
    return [{
      title,
      company,
      description: String(item.description ?? ""),
      location: item.location ? String(item.location) : undefined,
      applicationUrl: url.startsWith("http") ? url : undefined,
    }];
  });
}
