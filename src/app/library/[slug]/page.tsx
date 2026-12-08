import { Suspense } from "react";
import { SEED_WORKS } from "@db/seed/works";
import WorkDetail from "./WorkDetail";

export function generateStaticParams() {
  return process.env.NEXT_PUBLIC_AUEZOV_VISITOR === "1" ? SEED_WORKS.map(({ slug }) => ({ slug })) : [];
}

export default function WorkDetailPage() {
  return <Suspense><WorkDetail /></Suspense>;
}
