/* eslint-disable @next/next/no-img-element */
export function Logo({ size = 32 }: { size?: number }) {
  return <img src="/brand/logo.svg" width={size} height={size} alt="" />;
}

export function Wordmark({ className = "" }: { className?: string }) {
  return (
    <span className={`inline-flex items-center gap-2 font-display text-[1.15rem] font-bold tracking-tight text-white ${className}`}>
      <Logo size={30} />
      <span>
        Globetrotted<span className="text-amber">.</span>
      </span>
    </span>
  );
}
