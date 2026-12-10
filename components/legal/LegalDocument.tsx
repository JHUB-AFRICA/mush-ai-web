import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowLeft, Download } from "lucide-react";
import DiamondBullet from "@/components/ui/DiamondBullet";
import BackToTop from "@/components/ui/BackToTop";
import { CONTACT_INFO } from "@/lib/site";
import type { LegalDoc } from "@/lib/legal/types";

function linkifyFragment(text: string, keyPrefix: string): ReactNode[] {
  const tokenRegex = /(smartmushroom@jhubafrica\.com|0116900601)/g;
  return text.split(tokenRegex).map((segment, idx) => {
    if (segment === CONTACT_INFO.email) {
      return (
        <a
          key={`${keyPrefix}-${idx}`}
          href={CONTACT_INFO.emailHref}
          className="font-medium text-primary underline underline-offset-2 hover:text-primary-container"
        >
          {segment}
        </a>
      );
    }
    if (segment === CONTACT_INFO.phoneDisplay) {
      return (
        <a
          key={`${keyPrefix}-${idx}`}
          href={CONTACT_INFO.phoneHref}
          className="font-medium text-primary underline underline-offset-2 hover:text-primary-container"
        >
          {segment}
        </a>
      );
    }
    return segment;
  });
}

// Turns "**bold**", emails/phones, and "\n" inside a string into React nodes.
function renderInline(text: string): ReactNode[] {
  return text.split("\n").flatMap((line, lineIndex, lines) => {
    const parts = line.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
      part.startsWith("**") && part.endsWith("**") ? (
        <strong
          key={`${lineIndex}-${i}`}
          className="font-semibold text-on-surface"
        >
          {linkifyFragment(part.slice(2, -2), `b-${lineIndex}-${i}`)}
        </strong>
      ) : (
        <span key={`${lineIndex}-${i}`}>
          {linkifyFragment(part, `t-${lineIndex}-${i}`)}
        </span>
      ),
    );
    return lineIndex < lines.length - 1
      ? [...parts, <br key={`br-${lineIndex}`} />]
      : parts;
  });
}

function slugify(text: string) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

export default function LegalDocument({ doc }: { doc: LegalDoc }) {
  const sections = doc.blocks.filter((b) => b.t === "h2") as {
    t: "h2";
    x: string;
  }[];

  return (
    <main className="w-full bg-surface text-on-surface">
      <div className="mx-auto max-w-3xl px-6 py-16 md:py-24">
        {/* Top Action Bar: Back to Home on left, Download Button on far right */}
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-outline-variant/40 pb-5">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm font-medium text-primary transition-colors hover:text-primary-container hover:underline"
          >
            <ArrowLeft size={16} aria-hidden="true" />
            <span>Back to home</span>
          </Link>

          {doc.downloadHref ? (
            <a
              href={doc.downloadHref}
              download
              className="inline-flex items-center gap-2 rounded-xl bg-primary px-4 py-2.5 text-sm font-semibold text-on-primary shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:bg-primary-container active:scale-95"
            >
              <Download size={16} aria-hidden="true" />
              <span>{doc.downloadLabel ?? "Download Document"}</span>
            </a>
          ) : null}
        </div>

        <h1 className="mt-8 font-headline text-headline-lg-mobile font-bold tracking-tight text-primary md:text-headline-lg">
          {doc.title}
        </h1>

        {/* Table of contents */}
        <nav
          aria-label="Contents"
          className="mt-8 rounded-xl bg-surface-container-low p-5"
        >
          <p className="mb-3 text-sm font-semibold text-primary">Contents</p>
          <ul className="grid gap-x-6 gap-y-2 text-sm text-on-surface-variant sm:grid-cols-2">
            {sections.map((s) => (
              <li key={s.x} className="flex items-start gap-2.5">
                <DiamondBullet className="mt-1 size-3.5 shrink-0 text-primary/75" />
                <a
                  href={`#${slugify(s.x)}`}
                  className="transition-colors hover:text-on-surface"
                >
                  {s.x}
                </a>
              </li>
            ))}
          </ul>
        </nav>

        {/* Body */}
        <div className="mt-10 space-y-4 font-body text-body-md leading-relaxed text-on-surface-variant">
          {doc.blocks.map((block, i) => {
            switch (block.t) {
              case "h2":
                return (
                  <h2
                    key={i}
                    id={slugify(block.x)}
                    className="scroll-mt-24 pt-6 font-headline text-headline-sm font-bold tracking-tight text-primary md:text-headline-md"
                  >
                    {block.x}
                  </h2>
                );
              case "h3":
                return (
                  <h3
                    key={i}
                    className="pt-2 font-headline text-lg font-semibold tracking-tight text-on-surface"
                  >
                    {block.x}
                  </h3>
                );
              case "ul":
                return (
                  <ul
                    key={i}
                    className="list-disc space-y-1.5 pl-6 marker:text-primary"
                  >
                    {block.x.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                );
              default:
                return <p key={i}>{renderInline(block.x)}</p>;
            }
          })}
        </div>
      </div>

      <BackToTop />
    </main>
  );
}
