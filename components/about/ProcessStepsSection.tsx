import SectionHeading from "./SectionHeading";

const STEPS = [
  {
    step: "01",
    tag: "Substrate",
    title: "Prepare the substrate",
    text: "Farm waste like bagasse, wheat straw, and coffee husks is collected, shredded, and blended into an optimal organic growing medium.",
  },
  {
    step: "02",
    tag: "Inoculation",
    title: "Add the spawn",
    text: "Substrate blocks are seeded under cleanroom conditions with certified high-yield JKUAT strains (JAMBO101 & MAMBO101).",
  },
  {
    step: "03",
    tag: "Incubation",
    title: "Grow in the pumice room",
    text: "Modular volcanic pumice architecture naturally buffers temperature between 18°C–22°C and holds steady humidity throughout development.",
  },
  {
    step: "04",
    tag: "Telemetry",
    title: "Mush AI keeps watch",
    text: "Substrate and ambient sensor nodes log continuous environmental telemetry, alerting the grower to any microclimate shifts instantly.",
  },
  {
    step: "05",
    tag: "Harvest & Cycle",
    title: "Harvest and return",
    text: "Grade-A button mushrooms are harvested at peak cap density. Spent substrate is recycled back to local farmers as enriched organic fertilizer.",
  },
];

export default function ProcessStepsSection() {
  return (
    <section className="w-full bg-surface-container-low py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-6 lg:px-12">
        <SectionHeading
          center
          title="From farm waste to fresh harvest"
          intro="Five steps, and nothing goes to waste."
        />

        {/* Editorial architectural grid: Hairline dividers, big typography, zero generic icon boxes */}
        <div className="mt-14 overflow-hidden rounded-3xl border border-outline-variant/50 bg-surface-container-lowest shadow-sm">
          <ol className="grid grid-cols-1 divide-y divide-outline-variant/40 md:grid-cols-2 lg:grid-cols-5 md:divide-y-0 md:divide-x">
            {STEPS.map((s) => (
              <li
                key={s.step}
                className="group relative flex flex-col justify-between p-7 transition-colors duration-200 hover:bg-surface-container-low/40 lg:p-8"
              >
                {/* Step Top Bar: Monospaced index + category tag */}
                <div>
                  <div className="flex items-baseline justify-between">
                    <span className="font-headline text-3xl font-light tabular-nums tracking-tighter text-outline/80 transition-colors duration-200 group-hover:text-primary lg:text-4xl">
                      {s.step}
                    </span>
                  </div>

                  {/* Title & Body */}
                  <h3 className="mt-8 font-headline text-base font-semibold leading-snug tracking-tight text-primary lg:text-lg">
                    {s.title}
                  </h3>
                  <p className="mt-3 font-body text-xs leading-relaxed text-on-surface-variant sm:text-[13px]">
                    {s.text}
                  </p>
                </div>

                {/* Bottom editorial progress hairline indicator */}
                <div className="mt-8 pt-4">
                  <div className="h-0.5 w-8 rounded-full bg-outline-variant/50 transition-all duration-300 group-hover:w-full group-hover:bg-primary" />
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>
    </section>
  );
}
