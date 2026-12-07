import Image from "next/image";
import Link from "next/link";
import Icon from "@/components/ui/Icon";
import NewsletterForm from "./NewsletterForm";
import {
  CONTACT_INFO,
  FOOTER_QUICK_LINKS,
  LEGAL_LINKS,
  LOGO_FOOTER,
} from "@/lib/site";

const INSTITUTION_PARTNERS = [
  {
    name: "JKUAT",
    src: "/partners/jkuat.png",
    alt: "Jomo Kenyatta University of Agriculture and Technology (JKUAT) logo",
  },
  {
    name: "JHUB Africa",
    src: "/partners/jhub.png",
    alt: "JHUB Africa logo",
  },
];

export default function Footer() {
  return (
    <footer className="mt-auto w-full border-t border-outline-variant/40 bg-surface-container-low text-on-surface print:hidden">
      <div className="mx-auto max-w-7xl px-6 pb-8 pt-14 lg:px-12">
        {/* Main Uniform 4-Column Footer Grid */}
        <div className="grid grid-cols-1 gap-10 md:grid-cols-2 lg:grid-cols-12 lg:gap-8">
          {/* Column 1: Brand Overview */}
          <div className="flex flex-col gap-4 lg:col-span-4">
            <Link href="/" className="flex w-fit items-center gap-3">
              <Image
                src={LOGO_FOOTER}
                alt="SmartMushroom logo"
                width={44}
                height={44}
                className="h-11 w-auto object-contain"
              />
              <span className="font-headline text-xl font-bold tracking-tight text-primary">
                SmartMushroom
              </span>
            </Link>
            <p className="max-w-sm font-body text-sm leading-relaxed text-on-surface-variant">
              Smarter mushroom farming, powered by data. Precision
              climate-controlled pumice architecture and high-yield certified
              spawn across East Africa.
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {INSTITUTION_PARTNERS.map((partner) => (
                <div
                  key={partner.name}
                  className="relative flex h-10 w-24 shrink-0 items-center justify-start"
                >
                  <Image
                    src={partner.src}
                    alt={partner.alt}
                    width={200}
                    height={100}
                    quality={95}
                    className="h-full w-full object-contain object-left"
                  />
                </div>
              ))}
            </div>
          </div>

          {/* Column 2: Quick Links */}
          <div className="flex flex-col gap-3.5 lg:col-span-2">
            <h4 className="font-headline text-base font-bold tracking-tight text-primary">
              Quick Links
            </h4>
            <ul className="flex flex-col gap-2.5 font-body text-sm text-on-surface-variant">
              {FOOTER_QUICK_LINKS.map((l) => (
                <li key={l.label}>
                  <Link
                    href={l.href}
                    className="transition-colors hover:text-primary"
                  >
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Column 3: Contact & Hub */}
          <div className="flex flex-col gap-3.5 lg:col-span-3">
            <h4 className="font-headline text-base font-bold tracking-tight text-primary">
              Contact &amp; Hub
            </h4>
            <ul className="flex flex-col gap-2.5 font-body text-sm text-on-surface-variant">
              <li>
                <a
                  href={CONTACT_INFO.locationMapHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 transition-colors hover:text-primary hover:underline"
                  title="View JHUB Africa location on Google Maps"
                >
                  <Icon
                    name="location_on"
                    className="shrink-0 text-[16px] text-primary"
                  />
                  <span>{CONTACT_INFO.locationShort}</span>
                </a>
              </li>
              <li>
                <a
                  href={CONTACT_INFO.phoneHref}
                  className="inline-flex items-center gap-2 transition-colors hover:text-primary hover:underline"
                  title="Call SmartMushroom"
                >
                  <Icon
                    name="call"
                    className="shrink-0 text-[16px] text-primary"
                  />
                  <span>{CONTACT_INFO.phoneDisplay}</span>
                </a>
              </li>
              <li>
                <a
                  href={CONTACT_INFO.emailHref}
                  className="inline-flex items-center gap-2 transition-colors hover:text-primary hover:underline"
                  title="Email SmartMushroom"
                >
                  <Icon
                    name="mail"
                    className="shrink-0 text-[16px] text-primary"
                  />
                  <span className="wrap-break-words">
                    {CONTACT_INFO.email}
                  </span>
                </a>
              </li>
            </ul>
          </div>

          {/* Column 4: Newsletter */}
          <div className="flex flex-col gap-3.5 lg:col-span-3">
            <h4 className="font-headline text-base font-bold tracking-tight text-primary">
              Newsletter
            </h4>
            <p className="font-body text-sm leading-relaxed text-on-surface-variant">
              Monthly telemetry insights, new spawn releases, and practical
              farming guides.
            </p>
            <NewsletterForm />
          </div>
        </div>
        {/* Bottom Bar: Copyright on left, all legal agreements pushed to the furthest right end */}
        <div className="mt-12 flex flex-col items-start justify-between gap-4 border-t border-outline-variant/40 pt-6 text-xs font-medium text-on-surface-variant sm:flex-row sm:items-center">
          <p className="shrink-0">
            © {new Date().getFullYear()} SmartMushroom Ltd. All rights reserved.
          </p>
          <div className="flex flex-wrap items-center gap-x-6 gap-y-2 sm:ml-auto sm:justify-end">
            {LEGAL_LINKS.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                className="whitespace-nowrap transition-colors hover:text-primary"
              >
                {l.label}
              </Link>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}
