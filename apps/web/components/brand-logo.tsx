import Link from "next/link";
import { clsx } from "clsx";

type BrandLogoProps = {
  href?: string;
  compact?: boolean;
  className?: string;
};

export function BrandLogo({ href = "/", compact = false, className }: BrandLogoProps) {
  const content = (
    <span className={clsx("inline-flex items-center gap-2.5", className)} aria-label="TrackWatch">
      <BrandMark className="h-9 w-9 shrink-0" />
      {!compact ? (
        <span className="text-lg font-bold tracking-normal text-foreground">
          Track<span className="text-primary">Watch</span>
        </span>
      ) : null}
    </span>
  );

  if (!href) {
    return content;
  }

  return (
    <Link href={href} className="focus-ring rounded-md">
      {content}
    </Link>
  );
}

export function BrandMark({ className }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 40 40" role="img" aria-label="TrackWatch" xmlns="http://www.w3.org/2000/svg">
      <rect width="40" height="40" rx="10" fill="#0f8f83" />
      <path
        d="M7.8 20c3.3-5.2 7.4-7.8 12.2-7.8S28.9 14.8 32.2 20c-3.3 5.2-7.4 7.8-12.2 7.8S11.1 25.2 7.8 20Z"
        fill="rgba(255,255,255,0.16)"
        stroke="white"
        strokeWidth="2.2"
        strokeLinejoin="round"
      />
      <circle cx="20" cy="20" r="4.4" fill="white" />
      <path d="M15.2 22.3 18.4 19l3.1 2.5 4.2-5.9" fill="none" stroke="#f9b24e" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
      <circle cx="30.5" cy="9.5" r="3.5" fill="#f9b24e" />
    </svg>
  );
}
