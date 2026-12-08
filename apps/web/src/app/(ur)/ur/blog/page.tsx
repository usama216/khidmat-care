import { BlogIndexPage } from "@/components/blog/BlogPages";
import { blogIndexMetadata } from "@/components/blog/routes";
import { ur } from "@/content/ur";

export function generateMetadata() {
  return blogIndexMetadata("ur");
}

export default function Page() {
  return <BlogIndexPage t={ur} />;
}