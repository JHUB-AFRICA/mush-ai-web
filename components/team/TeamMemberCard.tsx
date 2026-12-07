import Image from "next/image";
import type { TeamMember } from "@/lib/team";

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? "")
    .join("");
}

export default function TeamMemberCard({ member }: { member: TeamMember }) {
  return (
    <article className="group flex h-full flex-col overflow-hidden rounded-3xl border border-surface-container-high/80 bg-surface-container-lowest p-6 shadow-xs transition-all duration-200 hover:-translate-y-1 hover:border-primary/30 hover:shadow-md">
      {/* Avatar & Header */}
      <div className="flex items-center gap-4">
        {member.avatar ? (
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-2xl border border-surface-container-high bg-surface-container">
            <Image
              src={member.avatar}
              alt={member.name}
              fill
              sizes="64px"
              className="object-cover transition-transform duration-300 group-hover:scale-105"
            />
          </div>
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-primary text-lg font-bold tracking-tight text-secondary-fixed shadow-xs">
            {getInitials(member.name)}
          </div>
        )}

        <div className="min-w-0">
          <h3 className="font-headline text-lg font-bold tracking-tight text-on-surface">
            {member.name}
          </h3>
          <p className="mt-0.5 text-xs font-semibold text-primary">
            {member.role}
          </p>
        </div>
      </div>

      {/* Bio */}
      <p className="mt-4 font-body text-sm leading-relaxed text-on-surface-variant">
        {member.bio}
      </p>

      {/* Focus Tags */}
      <div className="mb-6 mt-4 flex flex-wrap gap-1.5">
        {member.focus.map((tag) => (
          <span
            key={tag}
            className="rounded-full border border-surface-container-high bg-surface-container-low px-2.5 py-0.5 text-[11px] font-medium text-on-surface-variant"
          >
            {tag}
          </span>
        ))}
      </div>

      {/* Social Links: GitHub & LinkedIn (Flaticon assets) */}
      <div className="mt-auto flex items-center gap-2.5 border-t border-surface-container-high/70 pt-4">
        {member.github && (
          <a
            href={member.github}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${member.name} on GitHub`}
            className="inline-flex items-center gap-2 rounded-xl border border-surface-container-high bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-on-surface transition-colors hover:border-primary hover:bg-primary hover:text-on-primary"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white p-0.5">
              <Image
                src="/images/social/github.png"
                alt=""
                width={16}
                height={16}
                className="h-4 w-4 object-contain"
              />
            </span>
            <span>GitHub</span>
          </a>
        )}
        {member.linkedin && (
          <a
            href={member.linkedin}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`${member.name} on LinkedIn`}
            className="inline-flex items-center gap-2 rounded-xl border border-surface-container-high bg-surface-container-low px-3 py-1.5 text-xs font-semibold text-on-surface transition-colors hover:border-primary hover:bg-primary hover:text-on-primary"
          >
            <span className="flex h-5 w-5 items-center justify-center rounded-full bg-white p-0.5">
              <Image
                src="/images/social/linkedin.png"
                alt=""
                width={16}
                height={16}
                className="h-4 w-4 object-contain"
              />
            </span>
            <span>LinkedIn</span>
          </a>
        )}
      </div>
    </article>
  );
}
