import Image from "next/image";
import DiamondBullet from "@/components/ui/DiamondBullet";
import SectionHeading from "./SectionHeading";

const PARTS = [
  {
    title: "Pumice walls",
    text: "Insulate the room and soften outside heat and dryness.",
    image: "/images/shop/pumice-grow-kit.jpg",
    imageAlt: "Modular volcanic pumice grow room walls with corrugated roof",
  },
  {
    title: "Stacked shelves",
    text: "Growing levels use height instead of land, so no arable land is needed.",
    image: "/images/farm-structure/grow-room.jpg",
    imageAlt: "Multi-tier stacked mushroom growing shelves inside a grow room",
  },
  {
    title: "Substrate beds",
    text: "Bagasse, wheat straw or coffee husks that the mushrooms grow in.",
    image: "/images/about/mushrooms-brown.jpg",
    imageAlt: "Organic mushroom substrate beds fruiting fresh mushrooms",
  },
  {
    title: "Smart sensors",
    text: "Read temperature, humidity and CO₂ on every grow unit.",
    image: "/images/farm-structure/pumice-wall-sensor.jpg",
    imageAlt: "Climate sensor probe mounted directly onto a pumice grow wall",
  },
  {
    title: "Roof vents",
    text: "Let stale air out and fresh air in to keep CO₂ down.",
    image: "/images/about/pumice-rear.jpg",
    imageAlt: "Gable roof ventilation louvers at the top of a pumice grow house",
  },
];

export default function InsideRoomSection() {
  return (
    <section className="w-full bg-background py-16 md:py-24">
      <div className="mx-auto max-w-7xl px-6 lg:px-12">
        <SectionHeading
          title="What you will find in every grow room"
          intro="Five simple parts working together."
        />

        {/* Balanced 5-card grid: 3 across on row 1, 2 full-span cards on row 2 */}
        <ul className="mt-12 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-6">
          {PARTS.map((p, index) => (
            <li
              key={p.title}
              className={`group flex flex-col overflow-hidden rounded-2xl border border-surface-container-high/80 bg-surface-container-lowest shadow-xs transition-all duration-200 hover:-translate-y-0.5 hover:border-primary/35 hover:shadow-md ${
                index < 3 ? "lg:col-span-2" : "lg:col-span-3"
              }`}
            >
              <div
                className={`relative w-full overflow-hidden bg-surface-container ${
                  index < 3 ? "aspect-[16/10]" : "aspect-[16/9]"
                }`}
              >
                <Image
                  src={p.image}
                  alt={p.imageAlt}
                  fill
                  sizes={
                    index < 3
                      ? "(max-width: 768px) 92vw, (max-width: 1024px) 46vw, 30vw"
                      : "(max-width: 768px) 92vw, 46vw"
                  }
                  className="object-cover transition-transform duration-500 group-hover:scale-105"
                />
              </div>

              <div className="flex flex-1 items-start gap-3.5 p-5 sm:p-6">
                <DiamondBullet className="mt-1 size-4.5 shrink-0 text-primary transition-transform duration-200 group-hover:scale-110" />
                <div>
                  <h3 className="font-headline text-base font-semibold tracking-tight text-primary md:text-lg">
                    {p.title}
                  </h3>
                  <p className="mt-1.5 font-body text-sm leading-relaxed text-on-surface-variant">
                    {p.text}
                  </p>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
