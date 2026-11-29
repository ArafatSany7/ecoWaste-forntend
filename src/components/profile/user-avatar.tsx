import Image from "next/image";
import { Loader2 } from "lucide-react";

interface UserAvatarProps {
  url: string | null | undefined;
  name: string;
  size: number;
  busy?: boolean;
  className?: string;
}

export function UserAvatar({ url, name, size, busy, className }: UserAvatarProps) {
  const initial = (name.trim()[0] ?? "U").toUpperCase();
  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-[var(--site-accent)] font-semibold text-white ${className ?? ""}`}
      style={{ width: size, height: size, fontSize: Math.round(size * 0.4) }}
    >
      {url ? <Image src={url} alt="" fill sizes={`${size}px`} unoptimized className="object-cover" /> : <span aria-hidden>{initial}</span>}
      {busy && (
        <span className="absolute inset-0 flex items-center justify-center bg-black/45">
          <Loader2 className="h-1/2 w-1/2 max-h-6 max-w-6 animate-spin text-white" />
        </span>
      )}
    </span>
  );
}
