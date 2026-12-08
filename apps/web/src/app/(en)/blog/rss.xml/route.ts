import { rssFeed } from "@/lib/blog/rss";

export const dynamic = "force-static";

export function GET() {
  return rssFeed("en");
}