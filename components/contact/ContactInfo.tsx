import { Clock, Mail, MapPin, Phone, type LucideIcon } from "lucide-react";
import { CONTACT_INFO } from "@/lib/site";

type ContactDetail = {
  Icon: LucideIcon;
  title: string;
  value: string;
  href?: string;
  external?: boolean;
  actionLabel?: string;
};

const CONTACT_DETAILS: ContactDetail[] = [
  {
    Icon: Mail,
    title: "Email Address",
    value: CONTACT_INFO.email,
    href: CONTACT_INFO.emailHref,
    actionLabel: "Send an email to SmartMushroom",
  },
  {
    Icon: Phone,
    title: "Phone Number",
    value: CONTACT_INFO.phoneDisplay,
    href: CONTACT_INFO.phoneHref,
    actionLabel: "Call SmartMushroom",
  },
  {
    Icon: MapPin,
    title: "Our Location",
    value: CONTACT_INFO.locationLabel,
    href: CONTACT_INFO.locationMapHref,
    external: true,
    actionLabel: "View JHUB Africa location on Google Maps",
  },
  {
    Icon: Clock,
    title: "Working Hours",
    value: CONTACT_INFO.workingHours,
  },
];

export default function ContactInfo() {
  return (
    <div>
      <h2 className="font-headline text-headline-md font-bold tracking-tight text-white">
        Contact Information
      </h2>

      <p className="mt-3 max-w-md font-body text-body-sm leading-relaxed text-white/80 sm:text-body-md">
        Reach out to the SmartMushroom team for product inquiries, order
        assistance, and general support.
      </p>

      <div className="mt-8 space-y-5">
        {CONTACT_DETAILS.map((item) => {
          const iconBoxClass =
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-secondary-container/80 bg-secondary-container text-on-secondary shadow-sm transition-all duration-200";

          if (item.href) {
            return (
              <a
                key={item.title}
                href={item.href}
                target={item.external ? "_blank" : undefined}
                rel={item.external ? "noopener noreferrer" : undefined}
                title={item.actionLabel}
                aria-label={`${item.actionLabel}: ${item.value}`}
                className="group flex w-fit items-start gap-4 rounded-xl py-1 pr-2 outline-none focus-visible:ring-2 focus-visible:ring-primary-fixed"
              >
                <span
                  className={`${iconBoxClass} group-hover:scale-105 group-hover:border-primary-fixed/60 group-hover:bg-[#1b6e3a] group-hover:text-white`}
                >
                  <item.Icon size={21} aria-hidden="true" />
                </span>

                <div>
                  <h3 className="text-sm font-medium text-white/80">
                    {item.title}
                  </h3>
                  <span className="mt-1 block text-sm font-semibold text-secondary-container underline-offset-4 transition-colors group-hover:text-primary-fixed group-hover:underline">
                    {item.value}
                  </span>
                </div>
              </a>
            );
          }

          return (
            <div key={item.title} className="group flex items-start gap-4 py-1">
              <div
                className={`${iconBoxClass} group-hover:border-primary-fixed/60 group-hover:bg-[#1b6e3a] group-hover:text-white`}
              >
                <item.Icon size={21} aria-hidden="true" />
              </div>

              <div>
                <h3 className="text-sm font-medium text-white/80">
                  {item.title}
                </h3>
                <p className="mt-1 text-sm font-semibold text-secondary-container transition-colors group-hover:text-primary-fixed">
                  {item.value}
                </p>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

