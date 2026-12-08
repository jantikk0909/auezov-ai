export const isVisitor = process.env.NEXT_PUBLIC_AUEZOV_VISITOR === "1";

export function publicPath(path: string) {
  return path.startsWith("/") && !path.startsWith("//")
    ? `${process.env.NEXT_PUBLIC_AUEZOV_BASE_PATH ?? ""}${path}`
    : path;
}

export async function fetchPublicContent(url: string, init?: RequestInit) {
  if (!isVisitor) return fetch(url, init);
  const { visitorContent } = await import("./visitor-content");
  return visitorContent(url);
}
