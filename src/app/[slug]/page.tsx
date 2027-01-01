import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ExperienceShell } from "@/components/ExperienceShell";
import { COPY, ROUTE_SPOTS } from "@/lib/copy";

const VALID_SLUGS = ROUTE_SPOTS.flatMap((s) => (s.slug ? [s.slug] : []));

export function generateStaticParams() {
  return VALID_SLUGS.map((slug) => ({ slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const spot = ROUTE_SPOTS.find((s) => s.slug === slug);
  if (!spot) return {};
  return {
    title: spot.title,
    alternates: { canonical: `${COPY.SITE.url}/${slug}` },
  };
}

export default async function StageRoutePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  if (!VALID_SLUGS.includes(slug)) {
    notFound();
  }
  return <ExperienceShell initialSlug={slug} />;
}
