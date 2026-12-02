export default function DiamondBullet({
  className = "size-4 shrink-0 text-primary",
}: {
  className?: string;
}) {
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
