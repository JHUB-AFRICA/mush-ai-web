function DiamondCluster({ className = "size-4 text-secondary-fixed shrink-0 mt-1" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      className={className}
      aria-hidden="true"
    >
      {/* Top Diamond */}
      <polygon points="12,2 15.5,5.5 12,9 8.5,5.5" />
      {/* Bottom Diamond */}
      <polygon points="12,15 15.5,18.5 12,22 8.5,18.5" />
      {/* Left Diamond */}
      <polygon points="5.5,8.5 9,12 5.5,15.5 2,12" />
      {/* Right Diamond */}
      <polygon points="18.5,8.5 22,12 18.5,15.5 15,12" />
    </svg>
  );
}

export default function MushAiSection() {
  return (
    <section className="relative w-full bg-primary py-20 text-on-primary md:py-28">
      <div className="mx-auto max-w-7xl px-6 lg:px-12">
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

        {/* Human-Centered 2-Column Story: How It Helps & The 3 Essentials */}
        <div className="mt-14 grid grid-cols-1 gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left Column: Direct, plain-language farmer experience */}
          <div className="space-y-8 lg:col-span-7">
            <h3 className="font-headline text-xl font-semibold tracking-tight text-white sm:text-2xl">
              Farming with real-time confidence
            </h3>

            <div className="space-y-7">
              <div className="flex items-start gap-4">
                <DiamondCluster className="mt-1 size-4.5 shrink-0 text-secondary-fixed" />
                <div>
                  <h4 className="font-headline text-base font-bold text-white">
                    Early alerts before damage happens
                  </h4>
                  <p className="mt-1.5 font-body text-sm leading-relaxed text-inverse-on-surface/80">
                    Instead of discovering mold or dried pins days later, you get an instant WhatsApp or SMS prompt
                    the minute conditions drift from where your crop thrives.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <DiamondCluster className="mt-1 size-4.5 shrink-0 text-secondary-fixed" />
                <div>
                  <h4 className="font-headline text-base font-bold text-white">
                    Plain-language advice, not raw charts
                  </h4>
                  <p className="mt-1.5 font-body text-sm leading-relaxed text-inverse-on-surface/80">
                    You don&apos;t need to be a data scientist. Ask practical questions about your room in ordinary language
                    and receive actionable steps grounded in JKUAT agronomy expertise.
                  </p>
                </div>
              </div>

              <div className="flex items-start gap-4">
                <DiamondCluster className="mt-1 size-4.5 shrink-0 text-secondary-fixed" />
                <div>
                  <h4 className="font-headline text-base font-bold text-white">
                    Learns from every single harvest
                  </h4>
                  <p className="mt-1.5 font-body text-sm leading-relaxed text-inverse-on-surface/80">
                    Every completed flush feeds back into your farm&apos;s history, helping refine harvest timing,
                    casing moisture schedules, and future batch yields.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Right Column: Clean, calm breakdown of what matters */}
          <div className="rounded-3xl border border-white/10 bg-white/5 p-7 sm:p-9 lg:col-span-5">
            <h4 className="font-headline text-xs font-bold uppercase tracking-widest text-secondary-fixed">
              The 3 Essentials It Protects
            </h4>

            <div className="mt-6 divide-y divide-white/10">
              <div className="py-4 first:pt-0">
                <div className="flex items-baseline justify-between">
                  <span className="font-headline text-base font-bold text-white">Temperature</span>
                  <span className="text-xs font-semibold text-secondary-fixed">18°C – 22°C</span>
                </div>
                <p className="mt-1 font-body text-xs leading-relaxed text-inverse-on-surface/75">
                  Maintains stable climate for mycelium colonization without costly HVAC swings.
                </p>
              </div>

              <div className="py-4">
                <div className="flex items-baseline justify-between">
                  <span className="font-headline text-base font-bold text-white">Humidity</span>
                  <span className="text-xs font-semibold text-secondary-fixed">85% – 92% RH</span>
                </div>
                <p className="mt-1 font-body text-xs leading-relaxed text-inverse-on-surface/75">
                  Prevents dry caps or over-soaking that invites bacterial blotch and green mold.
                </p>
              </div>

              <div className="py-4 last:pb-0">
                <div className="flex items-baseline justify-between">
                  <span className="font-headline text-base font-bold text-white">Fresh Air &amp; CO₂</span>
                  <span className="text-xs font-semibold text-secondary-fixed">&lt; 1,200 ppm</span>
                </div>
                <p className="mt-1 font-body text-xs leading-relaxed text-inverse-on-surface/75">
                  Guides damper ventilation to keep mushroom stems short and caps thick and dense.
                </p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
