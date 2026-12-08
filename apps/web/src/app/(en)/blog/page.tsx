import { BlogIndexPage } from "@/components/blog/BlogPages";
import { blogIndexMetadata } from "@/components/blog/routes";
import { en } from "@/content/en";

export function generateMetadata() {
  return blogIndexMetadata("en");
}

export default function Page() {
  return <BlogIndexPage t={en} />;
}