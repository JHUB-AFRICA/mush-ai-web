export interface TeamMember {
  id: string;
  name: string;
  role: string;
  department: "website" | "onsite";
  bio: string;
  focus: string[];
  avatar?: string;
  github?: string;
  linkedin?: string;
}

/**
 * Edit names, photos (placed in /public/images/team/), bios, GitHub, and LinkedIn
 * links below to keep the Team page up to date.
 */
export const WEB_TECH_TEAM: TeamMember[] = [
  {
    id: "vincent-macharia",
    name: "Vincent Macharia",
    role: "Lead Full-Stack Developer",
    department: "website",
    bio: "Architects the SmartMushroom web platform, online storefront, seamless checkout experience, and internal store operations console.",
    focus: ["Platform Architecture", "Online Storefront", "Payments & Orders"],
    github: "https://github.com/vinnohkimani",
    linkedin: "https://www.linkedin.com/company/smartmushroom/",
  },
  {
    id: "faith-richu",
    name: "Faith Richu",
    role: "Frontend & Web Developer",
    department: "website",
    bio: "Crafts intuitive customer journeys across the storefront, contact experience, and responsive design system for Kenyan mushroom growers.",
    focus: ["Customer Experience", "Interface Design", "Storefront Pages"],
    github: "https://github.com/",
    linkedin: "https://www.linkedin.com/company/smartmushroom/",
  },
  {
    id: "iot-telemetry-lead",
    name: "Mush AI Telemetry Team",
    role: "Smart Farm & AI Systems",
    department: "website",
    bio: "Develops the embedded temperature, humidity, and CO₂ sensor nodes alongside the Mush AI advisory system that watches grow rooms 24/7.",
    focus: ["Climate Monitoring", "Sensor Hardware", "Grow Room Alerts"],
    github: "https://github.com/",
    linkedin: "https://www.linkedin.com/company/smartmushroom/",
  },
];

export const FARM_ONSITE_TEAM: TeamMember[] = [
  {
    id: "faith-mukami",
    name: "Faith Mukami",
    role: "Lead Mushroom Agronomist",
    department: "onsite",
    bio: "Leads hands-on mushroom cultivation, spawn quality control, and farmer training at the JKUAT / JHUB Africa demonstration farm in Juja.",
    focus: ["Spawn Lab", "Agronomy", "Farmer Training"],
    avatar: "/images/team/faith-mukami.jpg",
    github: "https://github.com/",
    linkedin: "https://www.linkedin.com/company/smartmushroom/",
  },
  {
    id: "grow-room-operations",
    name: "On-Site Grow Room Team",
    role: "Pumice Architecture & Cultivation",
    department: "onsite",
    bio: "Builds and manages our volcanic pumice grow houses, substrate pasteurization cycles, misting schedules, and daily Grade-A harvests.",
    focus: ["Pumice Structures", "Substrate Prep", "Harvest Ops"],
    github: "https://github.com/",
    linkedin: "https://www.linkedin.com/company/smartmushroom/",
  },
  {
    id: "outgrower-support",
    name: "Outgrower & Lab Support Team",
    role: "Quality Assurance & Farmer Onboarding",
    department: "onsite",
    bio: "Guides new growers through site inspections, certified JAMBO101 & MAMBO101 inoculation, and cold-chain order fulfillment from Juja.",
    focus: ["Site Inspections", "Outgrower Network", "Quality Assurance"],
    github: "https://github.com/",
    linkedin: "https://www.linkedin.com/company/smartmushroom/",
  },
];
