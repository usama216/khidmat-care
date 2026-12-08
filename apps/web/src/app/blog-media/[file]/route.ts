import { allImages, imageFile, imageSourceUrl } from "@/lib/blog/feed";

// Copies each blog picture into the built site at /blog-media/<id>.<ext>, so pictures load from
// our own domain and CDN. Runs while the site is built; there is no server afterwards.
export const dynamic = "force-static";
export const dynamicParams = false;

const PLACEHOLDER = "none.txt";

const TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  txt: "text/plain",
};

export async function generateStaticParams() {
  const images = await allImages();
  return images.length ? images.map((ref) => ({ file: imageFile(ref) })) : [{ file: PLACEHOLDER }];
}

export async function GET(_request: Request, { params }: { params: Promise<{ file: string }> }) {
  const { file } = await params;
  if (file === PLACEHOLDER) return new Response("", { headers: { "Content-Type": "text/plain" } });
  const [id, ext = ""] = file.split(".");
  const response = await fetch(imageSourceUrl(id), { redirect: "follow", cache: "force-cache" });
  if (!response.ok) throw new Error(`Could not copy blog picture ${file}: HTTP ${response.status}`);
  return new Response(await response.arrayBuffer(), {
    headers: { "Content-Type": TYPES[ext] ?? "application/octet-stream" },
  });
}