import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { Code2, ExternalLink, MapPin, Sprout } from "lucide-react";
import TeamMemberCard from "@/components/team/TeamMemberCard";
import BackToTop from "@/components/ui/BackToTop";
import { FARM_ONSITE_TEAM, WEB_TECH_TEAM } from "@/lib/team";
import { CONTACT_INFO } from "@/lib/site";

export const metadata: Metadata = {
  title: "Our Team | SmartMushroom Kenya",
  description:
    "Meet the software engineers, AI builders, and on-site mushroom agronomists behind SmartMushroom and Mush AI at JHUB Africa & JKUAT.",
};

export default function TeamPage() {
  return (
    <div className="flex w-full flex-col bg-background">
      {/* Hero Banner */}
      <section className="relative -mt-20 w-full overflow-hidden bg-primary pb-20 pt-32 text-on-primary md:pb-24 md:pt-36">
        <div aria-hidden className="absolute inset-0 z-0">
          <Image
            src="/images/farm-structure/grow-room.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
          <div className="absolute inset-0 bg-linear-to-r from-primary/95 via-primary/85 to-primary/70" />
          <div className="absolute inset-0 bg-linear-to-t from-primary/90 via-primary/35 to-primary/60" />
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-6 lg:px-12">
          <div className="max-w-3xl">
            <h1 className="mt-5 font-headline-xl-mobile text-headline-xl-mobile tracking-tight text-on-primary md:font-headline-xl md:text-headline-xl">
              The people behind{" "}
              <span className="text-secondary-fixed">SmartMushroom</span>
            </h1>
            <p className="mt-4 max-w-2xl font-body-lg text-base leading-relaxed text-inverse-on-surface/90 sm:text-lg">
              From writing the code and training Mush AI to cultivating certified
              spawn and managing volcanic pumice grow rooms in Juja, meet the
              multidisciplinary team bridging agronomy and technology.
            </p>
          </div>
        </div>
      </section>

      {/* Section 1: Website, Software & AI Engineering Team */}
      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-12 lg:py-20">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-secondary">
              <Code2 size={15} aria-hidden="true" />
              <span>Digital &amp; AI Engineering</span>
            </div>
            <h2 className="mt-2 font-headline-lg-mobile text-headline-lg-mobile font-bold tracking-tight text-primary md:font-headline-lg md:text-headline-lg">
              Website &amp; Technology Team
            </h2>
            <p className="mt-2 max-w-2xl font-body text-sm leading-relaxed text-on-surface-variant sm:text-base">
              The developers and engineers building the storefront, M-Pesa
              checkout, telemetry pipelines, and Mush AI monitoring platform.
            </p>
          </div>
        </div>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {WEB_TECH_TEAM.map((member) => (
            <TeamMemberCard key={member.id} member={member} />
          ))}
        </div>
      </section>

      {/* Section 2: On-Site Mushroom Farm & Agronomy Team */}
      <section className="w-full border-y border-surface-container-high/70 bg-surface-container-low py-16 lg:py-20">
        <div className="mx-auto max-w-7xl px-6 lg:px-12">
          <div>
            <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-primary">
              <Sprout size={15} aria-hidden="true" />
              <span>Farm &amp; Laboratory Operations</span>
            </div>
            <h2 className="mt-2 font-headline-lg-mobile text-headline-lg-mobile font-bold tracking-tight text-primary md:font-headline-lg md:text-headline-lg">
              On-Site Mushroom &amp; Agronomy Team
            </h2>
            <p className="mt-2 max-w-2xl font-body text-sm leading-relaxed text-on-surface-variant sm:text-base">
              The agronomists and growers working hands-on with spawn
              inoculation, volcanic pumice rooms, daily harvests, and farmer
              mentorship in Juja.
            </p>
          </div>

          <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
            {FARM_ONSITE_TEAM.map((member) => (
              <TeamMemberCard key={member.id} member={member} />
            ))}
          </div>
        </div>
      </section>

      {/* Section 3: Visit / Collaborate CTA */}
      <section className="mx-auto w-full max-w-7xl px-6 py-16 lg:px-12 lg:py-20">
        <div className="flex flex-col items-start justify-between gap-8 rounded-3xl bg-primary p-8 text-on-primary shadow-xl sm:p-12 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <h2 className="font-headline-lg-mobile text-headline-lg-mobile font-bold tracking-tight text-on-primary md:font-headline-lg md:text-headline-lg">
              Want to collaborate or visit our farm in Juja?
            </h2>
            <p className="mt-3 font-body text-sm leading-relaxed text-inverse-on-surface/85 sm:text-base">
              Whether you&apos;re a researcher, developer, outgrower, or
              partner looking to connect with our team at JHUB Africa, JKUAT —
              we&apos;d love to meet you.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <Link
              href="/contact"
              className="rounded-full bg-secondary-container px-7 py-3.5 font-label-lg text-label-lg font-bold text-on-secondary shadow-md transition-all hover:-translate-y-0.5 hover:bg-secondary"
            >
              Get in Touch
            </Link>
            <a
              href={CONTACT_INFO.locationMapHref}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-6 py-3.5 font-label-lg text-label-lg font-semibold text-white backdrop-blur-xs transition-colors hover:bg-white/20"
            >
              <MapPin size={16} aria-hidden="true" />
              <span>Find Us at JHUB</span>
              <ExternalLink size={14} aria-hidden="true" />
            </a>
          </div>
        </div>
      </section>

      <BackToTop />
    </div>
  );
}
