import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Code2, Cpu, Gamepad2, Sparkles, Zap, BrainCircuit, Wrench, Trophy, Rocket, GraduationCap, MessageSquare } from "lucide-react";
import { PageShell } from "@/components/PageShell";
import { Button } from "@/components/ui/button";
import heroBg from "@/assets/hero-bg.jpg";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "ItsaBDias — Aprende tecnología, crea el futuro" },
      { name: "description", content: "Comunidad gamer y tecnológica: programación, IA, hardware, Roblox y desarrollo de videojuegos." },
      { property: "og:title", content: "ItsaBDias — Comunidad Tech & Gamer" },
      { property: "og:description", content: "Aprende tecnología, crea el futuro." },
      { property: "og:type", content: "website" },
      { property: "og:url", content: "https://itsabdias.lovable.app/" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: "https://itsabdias.lovable.app/" }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@graph": [
            {
              "@type": "Organization",
              name: "ItsaBDias",
              url: "https://itsabdias.lovable.app/",
              description: "Comunidad gamer y tecnológica: programación, IA, hardware, Roblox y desarrollo de videojuegos.",
            },
            {
              "@type": "WebSite",
              name: "ItsaBDias",
              url: "https://itsabdias.lovable.app/",
              inLanguage: "es",
            },
          ],
        }),
      },
    ],
  }),
  component: Home,
});

const categories: { icon: typeof Code2; title: string; desc: string; to?: string }[] = [
  { icon: Code2, title: "Programación", desc: "Lenguajes, frameworks y buenas prácticas.", to: "/programacion" },
  { icon: BrainCircuit, title: "Inteligencia Artificial", desc: "IA, ML y herramientas del futuro.", to: "/ai" },
  { icon: Cpu, title: "Hardware & PCs", desc: "Builds, componentes y overclocking.", to: "/hardware" },
  { icon: Gamepad2, title: "Roblox Studio", desc: "Scripts, mundos y monetización.", to: "/roblox" },
  { icon: Sparkles, title: "Desarrollo de Juegos", desc: "Unity, Unreal y motores 2D/3D.", to: "/gamedev" },
  { icon: Zap, title: "Electricidad Básica", desc: "Circuitos, sensores y proyectos DIY.", to: "/electricidad" },
  { icon: Wrench, title: "Software & Ingeniería", desc: "DevOps, arquitectura y sistemas.", to: "/software" },
  { icon: Cpu, title: "Tecnología", desc: "Noticias, gadgets y tendencias.", to: "/tecnologia" },
];

const destinations = [
  { to: "/niveles", title: "Niveles y recompensas", detail: "Tu próxima conquista", Icon: Trophy },
  { to: "/projects", title: "Proyectos", detail: "Creaciones de la comunidad", Icon: Rocket },
  { to: "/academy", title: "Academy", detail: "Continúa aprendiendo", Icon: GraduationCap },
  { to: "/community", title: "Comunidad", detail: "Conecta con tu equipo", Icon: MessageSquare },
];

function Home() {
  return (
    <PageShell>
      <section className="home-hero relative flex items-center overflow-hidden border-b border-border">
        <img src={heroBg} alt="Universo tecnológico de ItsaBDias" className="absolute inset-0 h-full w-full object-cover object-center" fetchPriority="high" />
        <div className="home-hero-shade absolute inset-0" aria-hidden="true" />
        <div className="relative mx-auto w-full max-w-7xl px-5 py-12 sm:px-8 sm:py-16">
          <div className="flex items-center gap-2 text-xs font-mono text-neon-cyan">
            <span className="h-2 w-2 bg-neon-cyan rounded-full" /> TECH · GAMING · COMUNIDAD
          </div>
          <h1 className="mt-5 text-4xl font-black sm:text-6xl lg:text-7xl">ItsaBDias</h1>
          <p className="mt-4 max-w-xl text-xl font-semibold sm:text-2xl">Aprende tecnología. Crea tu siguiente nivel.</p>
          <p className="mt-4 max-w-lg text-base text-muted-foreground sm:text-lg">IA, proyectos y conocimiento para quienes no se conforman con jugar: quieren crear.</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Button asChild size="lg" className="font-bold"><Link to="/ai"><Sparkles /> Abrir NEXUS <ArrowRight /></Link></Button>
            <Button asChild variant="outline" size="lg"><Link to="/niveles"><Trophy /> Mis recompensas</Link></Button>
          </div>
        </div>
      </section>

      <nav aria-label="Accesos de la comunidad" className="border-b border-border bg-card/60">
        <div className="mx-auto grid max-w-7xl grid-cols-2 lg:grid-cols-4">
          {destinations.map(({ to, title, detail, Icon }) => (
            <Link key={to} to={to} className="group flex min-w-0 items-center gap-3 border-b border-border px-5 py-5 transition-colors hover:bg-secondary/70 sm:px-8 lg:border-b-0">
              <Icon className="h-6 w-6 shrink-0 text-neon-cyan" />
              <div className="min-w-0"><p className="text-sm font-bold sm:text-base">{title}</p><p className="mt-1 text-xs text-muted-foreground">{detail}</p></div>
              <ArrowRight className="ml-auto hidden h-4 w-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-1 sm:block" />
            </Link>
          ))}
        </div>
      </nav>

      <section className="px-5 py-12 sm:px-8 sm:py-16">
        <div className="mx-auto max-w-7xl">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
            <div><p className="mb-3 text-xs font-mono text-neon-cyan">EXPLORA / APRENDE / CREA</p><h2 className="text-2xl font-bold sm:text-3xl">Elige tu universo</h2></div>
            <Button asChild variant="ghost" className="text-neon-cyan"><Link to="/tutoriales">Ver tutoriales <ArrowRight /></Link></Button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {categories.map((c) => (
              <Link key={c.title} to={c.to ?? "/tutoriales"} className="home-category group flex min-h-44 flex-col rounded-lg border border-border p-5 transition-[transform,border-color] duration-200">
                <div className="flex items-center justify-between"><c.icon className="category-icon h-7 w-7 text-neon-cyan" /><ArrowRight className="h-4 w-4 text-muted-foreground group-hover:text-foreground" /></div>
                <h3 className="mt-5 text-base font-bold">{c.title}</h3>
                <p className="mt-2 text-sm text-muted-foreground">{c.desc}</p>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-border bg-secondary/30 px-5 py-10 sm:px-8">
        <div className="mx-auto flex max-w-7xl flex-col justify-between gap-6 sm:flex-row sm:items-center">
          <div><p className="text-xs font-mono text-neon-cyan">CREADO POR LA COMUNIDAD</p><h2 className="mt-3 text-xl font-bold sm:text-2xl">Tu próximo proyecto empieza aquí.</h2></div>
          <Button asChild variant="outline" size="lg"><Link to="/projects"><Rocket /> Explorar proyectos <ArrowRight /></Link></Button>
        </div>
      </section>
    </PageShell>
  );
}
