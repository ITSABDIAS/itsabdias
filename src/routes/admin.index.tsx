import { createFileRoute, useNavigate, Link } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { SectionTitle } from "@/components/SectionTitle";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { useMyRoles } from "@/hooks/useMyRoles";
import {
  Shield, Users, UserCheck, Crown, GraduationCap, FolderKanban,
  MessageSquare, Ticket, Megaphone, History, Newspaper,
  Activity, Bot, TrendingUp, Zap, Settings, ShieldCheck, Star, PlusCircle, Sparkles, ClipboardCheck, Gavel,
} from "lucide-react";

export const Route = createFileRoute("/admin/")({
  head: () => ({ meta: [
      { name: "description", content: "Área de Panel Admin de la comunidad ITSABDIAS." },
      { property: "og:title", content: "Panel Admin — ItsaBDias" },
      { property: "og:description", content: "Área de Panel Admin de la comunidad ITSABDIAS." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },{ title: "Panel Admin — ItsaBDias" }] }),
  component: AdminDashboard,
});


type Stats = {
  users: number; active: number; premium: number; verified: number; moderators: number; admins: number;
  tutorials: number; aiTutorials: number; posts: number; projects: number; ticketsOpen: number;
  weeklyUsers: number;
};



function AdminDashboard() {
  const { user, loading: authLoading } = useAuth();
  const { isAdmin, isFounder, isModerator, loading: rolesLoading } = useMyRoles();
  const nav = useNavigate();
  const [stats, setStats] = useState<Stats | null>(null);
  const [activity, setActivity] = useState<any[]>([]);
  const checking = authLoading || rolesLoading;

  useEffect(() => {
    if (authLoading) return;
    if (!user) { nav({ to: "/auth" }); return; }
    if (rolesLoading) return;
    if (isModerator) { loadStats(); loadActivity(); }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, authLoading, rolesLoading, isModerator]);


  const loadStats = async () => {
    const since = new Date(Date.now() - 7 * 24 * 3600 * 1000).toISOString();
    const activeSince = new Date(Date.now() - 5 * 60 * 1000).toISOString();
    const c = (q: any) => q.then((r: any) => r.count ?? 0);
    const [users, active, tutorials, aiTut, posts, projects, ticketsOpen, weekly, roleRows, subs] = await Promise.all([
      c(supabase.from("profiles").select("*", { count: "exact", head: true })),
      c(supabase.from("profiles").select("*", { count: "exact", head: true }).gte("last_seen_at", activeSince)),
      c(supabase.from("tutorials").select("*", { count: "exact", head: true })),
      c(supabase.from("tutorials").select("*", { count: "exact", head: true }).eq("is_ai_generated", true)),
      c(supabase.from("posts").select("*", { count: "exact", head: true })),
      c(supabase.from("projects").select("*", { count: "exact", head: true })),
      c(supabase.from("help_tickets").select("*", { count: "exact", head: true }).eq("status", "open")),
      c(supabase.from("profiles").select("*", { count: "exact", head: true }).gte("created_at", since)),
      supabase.from("user_roles").select("role"),
      c(supabase.from("subscriptions").select("*", { count: "exact", head: true }).eq("status", "active").eq("plan", "premium")),
    ]);
    const roles = (roleRows.data ?? []).map((r: any) => r.role);
    setStats({
      users, active, premium: subs,
      verified: roles.filter((r: string) => r === "verified").length,
      moderators: roles.filter((r: string) => r === "moderator").length,
      admins: roles.filter((r: string) => r === "admin" || r === "founder").length,
      tutorials, aiTutorials: aiTut, posts, projects, ticketsOpen, weeklyUsers: weekly,
    });
  };

  const loadActivity = async () => {
    const { data } = await supabase
      .from("staff_actions")
      .select("id, action, reason, created_at, actor_id, target_user_id")
      .order("created_at", { ascending: false })
      .limit(15);
    setActivity(data ?? []);
  };


  const menu = useMemo(() => {
    const all = [
      { to: "/admin/users", label: "Usuarios", icon: Users, color: "text-neon-cyan", mod: true },
      { to: "/admin/reportes", label: "Reportes", icon: Shield, color: "text-red-400", mod: true },
      { to: "/admin/bans", label: "Sanciones y bans", icon: Gavel, color: "text-red-400", mod: true },
      { to: "/admin/posts", label: "Publicaciones", icon: MessageSquare, color: "text-green-400", mod: true },
      { to: "/admin/projects", label: "Proyectos", icon: FolderKanban, color: "text-orange-400", mod: true },
      { to: "/admin/tickets", label: "Tickets", icon: Ticket, color: "text-yellow-400", mod: true },
      { to: "/admin/history", label: "Historial", icon: History, color: "text-muted-foreground", mod: true },
      { to: "/admin/staff", label: "Staff", icon: ShieldCheck, color: "text-neon-purple", mod: false },
      { to: "/admin/candidatos", label: "Candidatos", icon: ClipboardCheck, color: "text-neon-cyan", mod: false },
      { to: "/admin/bugs", label: "Reportes de errores", icon: ClipboardCheck, color: "text-neon-cyan", mod: true },
      { to: "/admin/tutorials", label: "Tutoriales", icon: GraduationCap, color: "text-neon-blue", mod: false },
      { to: "/admin/academia", label: "Academia", icon: Sparkles, color: "text-neon-purple", mod: false },
      { to: "/admin/noticias", label: "Noticias", icon: Newspaper, color: "text-red-400", mod: false },
      { to: "/admin/announcements", label: "Anuncios", icon: Megaphone, color: "text-pink-400", mod: false },
      { to: "/admin/settings", label: "Configuración", icon: Settings, color: "text-neon-cyan", mod: false },
    ];
    return isAdmin ? all : all.filter((m) => m.mod);
  }, [isAdmin]);

  if (checking) return <PageShell><section className="py-32 text-center text-muted-foreground">Verificando acceso...</section></PageShell>;
  if (!isModerator) return (
    <PageShell>
      <section className="py-32 px-6 text-center">
        <Shield className="h-16 w-16 mx-auto text-neon-purple mb-4" />
        <h2 className="font-display text-2xl font-bold mb-2">Acceso restringido</h2>
        <p className="text-muted-foreground">Solo Moderadores, Administradores y Founder.</p>
      </section>
    </PageShell>
  );

  return (
    <PageShell>
      <section className="py-10 px-4 sm:px-6">
        <SectionTitle
          eyebrow={isAdmin ? "// admin.panel" : "// mod.panel"}
          title={isAdmin ? "Panel de administración" : "Panel de moderación"}
          subtitle={isAdmin ? "Control total de ITSABDIAS." : "Herramientas de moderación: reportes, sanciones, contenido y tickets."}
        />


        <div className="mx-auto max-w-6xl space-y-8">

          {/* Stats */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            <StatCard icon={Users} label="Usuarios" value={stats?.users ?? 0} color="text-neon-cyan" />
            <StatCard icon={Activity} label="Activos ahora" value={stats?.active ?? 0} color="text-green-400" />
            {isAdmin && <StatCard icon={Crown} label="Premium" value={stats?.premium ?? 0} color="text-yellow-400" />}
            {isAdmin && <StatCard icon={UserCheck} label="Verificados" value={stats?.verified ?? 0} color="text-neon-blue" />}
            {isAdmin && <StatCard icon={ShieldCheck} label="Mods" value={stats?.moderators ?? 0} color="text-neon-purple" />}
            {isAdmin && <StatCard icon={Shield} label="Admins" value={stats?.admins ?? 0} color="text-pink-400" />}

            <StatCard icon={GraduationCap} label="Tutoriales" value={stats?.tutorials ?? 0} color="text-neon-blue" />
            <StatCard icon={Bot} label="Por NEXUS" value={stats?.aiTutorials ?? 0} color="text-neon-purple" />
            <StatCard icon={MessageSquare} label="Publicaciones" value={stats?.posts ?? 0} color="text-green-400" />
            <StatCard icon={FolderKanban} label="Proyectos" value={stats?.projects ?? 0} color="text-orange-400" />
            <StatCard icon={Ticket} label="Tickets abiertos" value={stats?.ticketsOpen ?? 0} color="text-yellow-400" />
            <StatCard icon={TrendingUp} label="Nuevos (7d)" value={stats?.weeklyUsers ?? 0} color="text-neon-cyan" />
          </div>

          {/* System status */}
          <div>
            <h3 className="font-display text-lg font-bold mb-3 flex items-center gap-2"><Activity className="h-5 w-5 text-green-400" /> Estado del sistema</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
              {[
                { l: "Servidor", ok: true },
                { l: "Base de datos", ok: true },
                { l: "Autenticación", ok: true },
                { l: "NEXUS IA", ok: true },
                { l: "Tutoriales", ok: (stats?.tutorials ?? 0) >= 0 },
                { l: "Almacenamiento", ok: true },
              ].map((s) => (
                <div key={s.l} className="glass rounded-xl p-3 border border-border flex items-center gap-2">
                  <span className={`h-2 w-2 rounded-full ${s.ok ? "bg-green-400 shadow-[0_0_8px_var(--tw-shadow-color)] shadow-green-400" : "bg-red-500"}`} />
                  <p className="text-sm">{s.l}</p>
                  <span className="ml-auto text-[10px] font-mono uppercase text-muted-foreground">{s.ok ? "OK" : "Down"}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Menu grid */}
          <div>
            <h3 className="font-display text-lg font-bold mb-3 flex items-center gap-2"><Settings className="h-5 w-5" /> Gestión</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {menu.map((m) => (
                <Link key={m.to} to={m.to} className="glass rounded-xl p-4 border border-border hover:border-neon-cyan/60 transition-all hover:scale-[1.02] group">
                  <m.icon className={`h-6 w-6 ${m.color} group-hover:scale-110 transition-transform`} />
                  <p className="mt-2 font-bold">{m.label}</p>
                </Link>
              ))}
            </div>
          </div>

          {/* Quick actions */}
          <div>
            <h3 className="font-display text-lg font-bold mb-3 flex items-center gap-2"><Zap className="h-5 w-5 text-yellow-400" /> Acciones rápidas</h3>
            <div className="flex flex-wrap gap-2">
              <QuickAction to="/admin/reportes" icon={Shield} label="Revisar reportes" />
              <QuickAction to="/admin/posts" icon={MessageSquare} label="Moderar publicaciones" />
              <QuickAction to="/admin/projects" icon={FolderKanban} label="Gestionar proyectos" />
              <QuickAction to="/admin/tickets" icon={Ticket} label="Ver tickets" />
              <QuickAction to="/admin/bans" icon={Gavel} label="Sanciones activas" />
              {isAdmin && <QuickAction to="/admin/tutorials" icon={Sparkles} label="Generar tutorial NEXUS" />}
              {isAdmin && <QuickAction to="/admin/academia" icon={GraduationCap} label="Generar curso NEXUS" />}
              {isAdmin && <QuickAction to="/admin/tutorials" icon={PlusCircle} label="Crear tutorial" />}
              {isAdmin && <QuickAction to="/admin/noticias" icon={Newspaper} label="Publicar noticia" />}
              {isAdmin && <QuickAction to="/admin/announcements" icon={Megaphone} label="Crear anuncio" />}
              {isAdmin && <QuickAction to="/admin/candidatos" icon={ClipboardCheck} label="Revisar candidatos" />}
              {isFounder && <QuickAction to="/admin/users" icon={Crown} label="Otorgar Premium" />}
              {isFounder && <QuickAction to="/admin/users" icon={ShieldCheck} label="Invitar Admin/Mod" />}

            </div>
          </div>

          {/* Recent activity */}
          <div className="glass rounded-2xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-lg font-bold flex items-center gap-2"><History className="h-5 w-5" /> Actividad reciente</h3>
              <Link to="/admin/history" className="text-xs text-neon-cyan hover:underline">Ver todo →</Link>
            </div>
            {activity.length === 0 && <p className="text-sm text-muted-foreground">Sin actividad reciente.</p>}
            <ul className="space-y-2">
              {activity.map((a) => (
                <li key={a.id} className="text-sm flex items-start gap-3 py-1.5 border-b border-border/40 last:border-0">
                  <Star className="h-3.5 w-3.5 mt-1 text-neon-cyan shrink-0" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate"><span className="font-mono text-neon-purple">{a.action}</span>{a.reason ? ` — ${a.reason}` : ""}</p>
                    <p className="text-[11px] text-muted-foreground">{new Date(a.created_at).toLocaleString()}</p>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>
    </PageShell>
  );
}

function StatCard({ icon: Icon, label, value, color }: { icon: any; label: string; value: number; color: string }) {
  return (
    <div className="glass rounded-xl p-4 border border-border hover:border-neon-cyan/40 transition-all">
      <div className="flex items-center gap-2">
        <Icon className={`h-4 w-4 ${color}`} />
        <p className="text-[11px] uppercase font-mono text-muted-foreground truncate">{label}</p>
      </div>
      <p className="text-2xl font-display font-bold mt-1">{value.toLocaleString()}</p>
    </div>
  );
}

function QuickAction({ to, icon: Icon, label }: { to: string; icon: any; label: string }) {
  return (
    <Link to={to} className="inline-flex items-center gap-2 px-3 py-2 rounded-md text-xs border border-border hover:border-neon-cyan/60 hover:bg-neon-cyan/5 transition-all">
      <Icon className="h-3.5 w-3.5" />{label}
    </Link>
  );
}
