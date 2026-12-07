import Image from "next/image";
import DiamondBullet from "@/components/ui/DiamondBullet";

const CLIMATE_TARGETS = [
  {
    metric: "18°C – 22°C",
    label: "Temperature",
    note: "Steady warmth for mycelium colonization without costly HVAC swings.",
  },
  {
    metric: "85% – 92%",
    label: "Relative Humidity",
    note: "Balanced misting that prevents dry caps and bacterial blotch.",
  },
  {
    metric: "< 1,200 ppm",
    label: "Fresh Air & CO₂",
    note: "Timed damper ventilation for short stems and thick, dense caps.",
  },
];

export default function MushAiSection() {
  return (
    <section className="relative w-full overflow-hidden bg-primary py-20 text-on-primary md:py-28">
      {/* Full-bleed grow-room background photo with layered dark-green gradients */}
      <div aria-hidden className="absolute inset-0 z-0">
        <Image
          src="/images/farm-structure/grow-room.jpg"
          alt=""
          fill
          sizes="100vw"
          className="object-cover object-center"
        />
        <div className="absolute inset-0 bg-linear-to-r from-primary/95 via-primary/85 to-primary/70" />
        <div className="absolute inset-0 bg-linear-to-t from-primary/85 via-primary/25 to-primary/65" />
      </div>

      <div className="relative z-10 mx-auto max-w-7xl px-6 lg:px-12">
        {/* Editorial Top Heading */}
        <div className="max-w-3xl">
          <h2 className="mt-3 font-headline-lg-mobile text-headline-lg-mobile font-bold tracking-tight text-on-primary md:font-headline-lg md:text-headline-lg">
            Your farm&apos;s eyes, <span className="text-secondary-fixed">day and night</span>
          </h2>
          <p className="mt-4 font-body-lg text-base leading-relaxed text-inverse-on-surface/90 sm:text-lg">
            Mushrooms don&apos;t wait for farm visits. Mush AI quietly watches the room 24/7,
            translating raw climate shifts into simple, straightforward advice sent directly to your phone.
          </p>
        </div>

        {/* Human-Centered 2-Column Layout: Farmer Experience & Open Editorial Climate Readout */}
        <div className="mt-14 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left Column: Direct, plain-language farmer experience */}
          <div className="space-y-8 lg:col-span-7">
            <h3 className="font-headline text-xl font-semibold tracking-tight text-white sm:text-2xl">
              Farming with real-time confidence
            </h3>

            <div className="space-y-7">
              <div className="flex items-start gap-4">
                <DiamondBullet className="mt-1 size-4.5 shrink-0 text-secondary-fixed" />
                <div>
                  <h4 className="font-headline text-base font-bold text-white">
                    Early alerts before damage happens
                  </h4>
                  <p className="mt-1.5 font-body text-sm leading-relaxed text-inverse-on-surface/85">
                    Instead of discovering mold or dried pins days later, you get an instant WhatsApp or SMS prompt
                    the minute conditions drift from where your crop thrives.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <DiamondBullet className="mt-1 size-4.5 shrink-0 text-secondary-fixed" />
                <div>
                  <h4 className="font-headline text-base font-bold text-white">
                    Plain-language advice, not raw charts
                  </h4>
                  <p className="mt-1.5 font-body text-sm leading-relaxed text-inverse-on-surface/85">
                    You don&apos;t need to be a data scientist. Ask practical questions about your room in ordinary language
                    and receive actionable steps grounded in JKUAT agronomy expertise.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <DiamondBullet className="mt-1 size-4.5 shrink-0 text-secondary-fixed" />
                <div>
                  <h4 className="font-headline text-base font-bold text-white">
                    Learns from every single harvest
                  </h4>
                  <p className="mt-1.5 font-body text-sm leading-relaxed text-inverse-on-surface/85">
                    Every completed flush feeds back into your farm&apos;s history, helping refine harvest timing,
                    casing moisture schedules, and future batch yields.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Cardless editorial climate targets & live farmer alert preview */}
          <div className="flex flex-col justify-between lg:col-span-5 lg:border-l lg:border-white/15 lg:pl-12">
              <dl className="mt-7 divide-y divide-white/15">
                {CLIMATE_TARGETS.map((item) => (
                  <div key={item.label} className="py-5 first:pt-0">
                    <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                      <dt className="font-headline text-sm font-semibold uppercase tracking-wider text-primary-fixed-dim">
                        {item.label}
                      </dt>
                      <dd className="font-headline text-2xl font-bold tracking-tight text-white sm:text-[26px]">
                        {item.metric}
                      </dd>
                    </div>
                    <p className="mt-1.5 font-body text-xs leading-relaxed text-inverse-on-surface/80">
                      {item.note}
                    </p>
                  </div>
                ))}
              </dl>
            </div>          
          </div>
        </div>
    </section>
  );
}
