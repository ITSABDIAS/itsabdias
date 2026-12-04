export function MembershipBanner({ plan }: { plan: "premium" | "plus" }) {
  const plus = plan === "plus";
  return (
    <div aria-hidden className={`absolute inset-0 overflow-hidden ${plus ? "banner-plus" : "banner-premium"}`}>
      <div className="banner-grid absolute inset-0" />
      <div className="banner-sweep absolute inset-0" />
      {plus && <>
        <div className="plus-scan absolute inset-x-0 top-0 h-1/4" />
        <div className="plus-ring plus-orbit absolute -left-12 -top-12 h-48 w-48 rounded-full" />
        <div className="plus-ring plus-orbit-rev absolute -right-10 -bottom-16 h-56 w-56 rounded-full" />
        <div className="plus-pulse absolute left-1/3 top-1/2 h-24 w-24 -translate-y-1/2 rounded-full bg-neon-purple/30 blur-2xl" />
        <div className="plus-pulse absolute right-1/4 top-1/4 h-20 w-20 rounded-full bg-neon-cyan/30 blur-2xl" style={{ animationDelay: "1.5s" }} />
        <div className="plus-orbit absolute bottom-6 right-28 h-14 w-14 rotate-45 border-2 border-neon-purple/60" />
        <div className="plus-orbit-rev absolute left-1/2 top-4 h-8 w-8 border border-neon-cyan/70" />
      </>}
      <div className={`absolute inset-0 ${plus ? "text-neon-cyan" : "text-premium"}`}>
        {Array.from({ length: plus ? 26 : 10 }, (_, i) => (
          <span key={i} className={`banner-particle ${plus && i % 2 ? "text-neon-purple" : ""}`} style={{ left: `${(i * 53) % 100}%`, animationDelay: `${(i * 0.37) % 4}s` }} />
        ))}
      </div>
      <span className={`absolute right-4 top-4 rounded-sm border px-2 py-1 font-display text-xs font-bold tracking-[0.3em] ${plus ? "plus-badge" : "border-premium/60 text-premium"}`}>
        {plus ? "NEXUS PLUS" : "PREMIUM"}
      </span>
    </div>
  );
}
