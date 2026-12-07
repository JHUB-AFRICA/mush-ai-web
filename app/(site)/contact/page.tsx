import type { Metadata } from "next";
import Image from "next/image";
import ContactHeader from "@/components/contact/ContactHeader";
import ContactInfo from "@/components/contact/ContactInfo";
import ContactForm from "@/components/contact/ContactForm";
import ContactSocials from "@/components/contact/ContactSocials";
import BackToTop from "@/components/ui/BackToTop";

export const metadata: Metadata = {
  title: "Contact Us | SmartMushroom Kenya",
  description:
    "Get in touch with the SmartMushroom team for product inquiries, orders, grow kits, spawn, training, and smart farm consultation in Juja, Kenya.",
  openGraph: {
    title: "Contact Us | SmartMushroom Kenya",
    description:
      "Get in touch with the SmartMushroom team for product inquiries, orders, grow kits, spawn, training, and smart farm consultation in Juja, Kenya.",
  },
};

export default function ContactPage() {
  return (
    <main className="min-h-screen bg-primary text-white">
      {/* Upper contact header, info & form with background photo */}
      <div className="relative isolate overflow-hidden">
        <div aria-hidden className="absolute inset-0 -z-20">
          <Image
            src="/images/hero/hero-mushroom.jpg"
            alt=""
            fill
            priority
            sizes="100vw"
            className="object-cover object-center"
          />
        </div>
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-linear-to-b from-primary/82 via-primary/72 to-primary/92"
        />
        <div
          aria-hidden
          className="absolute inset-0 -z-10 bg-linear-to-r from-primary/55 via-transparent to-primary/35"
        />

        {/* Page header */}
        <ContactHeader />

        {/* Main content grid */}
        <section className="mx-auto grid max-w-6xl gap-10 px-6 pb-16 md:grid-cols-2 md:pb-24">
          <ContactInfo />
          <ContactForm />
        </section>
      </div>

      {/* Social links on solid primary background */}
      <ContactSocials />
      <BackToTop />
    </main>
  );
}
