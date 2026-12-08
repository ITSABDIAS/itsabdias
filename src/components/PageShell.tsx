import { ReactNode } from "react";
import { Navbar } from "./Navbar";
import { Footer } from "./Footer";
import { AnnouncementBanner } from "./AnnouncementBanner";
import { useMySanction } from "@/hooks/useMySanction";
import { useAuth } from "@/hooks/useAuth";
import { BackButton } from "./BackButton";
import { SanctionScreen, MuteBanner } from "./SanctionScreen";

export function PageShell({ children }: { children: ReactNode }) {
  const { sanction, loading } = useMySanction();
  const { signOut } = useAuth();

  const blocked = !loading && sanction && (sanction.status === "suspended" || sanction.status === "banned");

  if (blocked && sanction) {
    return <SanctionScreen sanction={sanction} onSignOut={() => signOut()} />;
  }

  return (
    <div className="site-shell relative min-h-screen">
      <div className="fixed inset-0 -z-10 bg-background pointer-events-none" aria-hidden="true" />
      <Navbar />
      <AnnouncementBanner />
      <main className="pt-16">
        <BackButton />
        {!loading && sanction?.status === "muted" && (
          <div className="px-4 sm:px-6"><MuteBanner sanction={sanction} /></div>
        )}
        {children}
      </main>
      <Footer />
    </div>
  );
}
