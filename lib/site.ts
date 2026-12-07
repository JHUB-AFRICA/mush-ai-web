export const LOGO_HEADER =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuDXPvkK108X46B880piDauNu7ixFJyMsJZMLCfU7tWxwfjQVAp0ottUgTgp5Z5mSxXUZ6Agtl9S2jffQuvU-e9VpVOiCFMaBYqrhPvRGaMgWIE9i8C-CYVQlEN4BEv54bx4hBKEDhskP40okJItEEL2lSYlEHLDZsPeeEINd1RZjqUWjWu0nFhxi9VvCSfq3uPj3N1n0d4BJ1k3yyiCJv0HKR2N88kxDatZPpjHntD8xnncSEEtgKr-ESRnmdYUDEJh9g";
export const LOGO_FOOTER =
  "https://lh3.googleusercontent.com/aida-public/AB6AXuArBVpYOJQXBUOZB6oV2vG5nwsKtLWQ-61pXqxAd2o9xe0-EBvM5jZA9WHrFg3fMgNfg_kc7V_mf6PSTz_P-s34Dcmo414m-WpKpxzUx_iorfw86wXyq4tB5orxPtqzvJ4TIusImTidk4zHpY5iRXLMF_WIJbxEIy4f5wFzNG36p7bivFllBbA2hk7lIpOJBHLfAD9tux-vIi6CBYGZIGJXsJIvbtk-btUh6qsFfVwtpZcXpCJC97FX_bZ1E6j-oixlig";

export const NAV_LINKS = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Shop & Services", href: "/shop" },
  { label: "Team", href: "/team" },
  { label: "Contact", href: "/contact" },
];

export const FOOTER_QUICK_LINKS = [
  { label: "Home Overview", href: "/" },
  { label: "Farmer Training", href: "/about" },
  { label: "Fresh Spawn & Yields", href: "/shop" },
  { label: "Meet the Team", href: "/team" },
  { label: "Contact Us", href: "/contact" },
];

export const LEGAL_LINKS = [
  { label: "Privacy Policy", href: "/privacy" },
  { label: "Terms & Conditions", href: "/terms" },
  { label: "Outgrower Agreement", href: "/farmer-portal-access" },
];

// TODO: replace with the real profile URLs
export const SOCIAL = { instagram: "#", tiktok: "#" };

export const CONTACT_INFO = {
  email: "smartmushroom@jhubafrica.com",
  emailHref: "mailto:smartmushroom@jhubafrica.com",
  phoneDisplay: "0116900601",
  phoneHref: "tel:+254116900601",
  locationLabel: "JHUB Africa, JKUAT — Juja, Kiambu County, Kenya",
  locationShort: "JHUB Africa, Juja, Kiambu County, Kenya",
  locationMapHref:
    "https://www.google.com/maps/search/?api=1&query=JHUB+Africa,+JKUAT,+Juja,+Kenya",
  workingHours: "Monday – Friday, 8:00 AM – 5:00 PM",
} as const;
