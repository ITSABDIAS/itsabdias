import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useRef, useState } from "react";
import { PageShell } from "@/components/PageShell";
import { SectionTitle } from "@/components/SectionTitle";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/hooks/useAuth";
import { toast } from "sonner";
import { Send, MessageSquare, Loader2, User as UserIcon, ArrowLeft, Search, CheckCheck, Check, Smile, Sticker as StickerIcon, Film, Trash2, MoreVertical } from "lucide-react";
import { EMOJIS, STICKERS, stickerById, isValidGifUrl } from "@/lib/chatMedia";
import { RankBadge, topRank, type RankSlug } from "@/components/RankBadge";
import { useUserRoles } from "@/hooks/useUserRoles";
import { PremiumName, PremiumAvatarRing } from "@/components/PremiumName";

export const Route = createFileRoute("/messages")({
  validateSearch: (s: Record<string, unknown>): { to?: string; c?: string } => {
    const out: { to?: string; c?: string } = {};
    if (typeof s.to === "string") out.to = s.to;
    if (typeof s.c === "string") out.c = s.c;
    return out;
  },
  head: () => ({
    meta: [
      { property: "og:title", content: "Mensajes — ItsaBDias" },
      { property: "og:description", content: "Chats privados con la comunidad ItsaBDias." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      { name: "robots", content: "noindex" },
      { title: "Mensajes — ItsaBDias" },
      { name: "description", content: "Chats privados con la comunidad ItsaBDias." },
    ],
  }),
  component: MessagesPage,
});

type Conversation = {
  id: string;
  user1_id: string;
  user2_id: string;
  last_message_at: string;
  last_message_preview: string | null;
  user1_cleared_at: string | null;
  user2_cleared_at: string | null;
};
type Profile = { id: string; username: string; avatar_url: string | null };
type DM = {
  id: string;
  conversation_id: string;
  sender_id: string;
  recipient_id: string;
  content: string;
  kind: string;
  read_at: string | null;
  created_at: string;
};

const timeAgo = (iso: string) => {
  const s = Math.floor((Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "ahora";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};

function MessagesPage() {
  const { user, loading: authLoading } = useAuth();
  const nav = useNavigate();
  const search = Route.useSearch();
  const [convs, setConvs] = useState<Conversation[]>([]);
  const [profiles, setProfiles] = useState<Map<string, Profile>>(new Map());
  const [unreadByConv, setUnreadByConv] = useState<Map<string, number>>(new Map());
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<DM[]>([]);
  const [draft, setDraft] = useState("");
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [query, setQuery] = useState("");
  const bottomRef = useRef<HTMLDivElement>(null);
  const [panel, setPanel] = useState<null | "emoji" | "sticker" | "gif">(null);
  const [gifUrl, setGifUrl] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);

  // Redirect when not authed
  useEffect(() => {
    if (!authLoading && !user) nav({ to: "/auth" });
  }, [user, authLoading, nav]);

  // Auto-start convo from ?to=<userId>
  useEffect(() => {
    if (!user || !search.to) return;
    (async () => {
      const { data, error } = await supabase.rpc("get_or_create_conversation", { _other: search.to! });
      if (error) return toast.error(error.message);
      if (data) {
        setActiveId(data as string);
        nav({ to: "/messages", search: { c: data as string }, replace: true });
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id, search.to]);

  useEffect(() => {
    if (search.c) setActiveId(search.c);
  }, [search.c]);

  const loadConversations = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from("conversations")
      .select("id, user1_id, user2_id, last_message_at, last_message_preview, user1_cleared_at, user2_cleared_at")
      .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
      .order("last_message_at", { ascending: false });
    if (error) { toast.error(error.message); setLoading(false); return; }
    const visible = ((data ?? []) as Conversation[]).filter((c) => { const cl = c.user1_id === user.id ? c.user1_cleared_at : c.user2_cleared_at; return !cl || new Date(c.last_message_at) > new Date(cl); });
    setConvs(visible);

    // Profiles of the "other" users
    const otherIds = Array.from(new Set(
      (data ?? []).map((c) => (c.user1_id === user.id ? c.user2_id : c.user1_id))
    ));
    if (otherIds.length) {
      const { data: profs } = await supabase
        .from("profiles").select("id, username, avatar_url").in("id", otherIds);
      const m = new Map<string, Profile>();
      (profs ?? []).forEach((p: any) => m.set(p.id, p));
      setProfiles(m);
    }

    // Unread counts per conversation (where I'm recipient and unread)
    const { data: unreadRows } = await supabase
      .from("direct_messages")
      .select("conversation_id")
      .eq("recipient_id", user.id)
      .is("read_at", null);
    const cnt = new Map<string, number>();
    (unreadRows ?? []).forEach((r: any) => cnt.set(r.conversation_id, (cnt.get(r.conversation_id) ?? 0) + 1));
    setUnreadByConv(cnt);

    setLoading(false);
  };

  useEffect(() => {
    if (!user) return;
    loadConversations();
    // Realtime disabled for privacy; poll instead
    const iv = setInterval(loadConversations, 8000);
    return () => { clearInterval(iv); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id]);

  // Messages for active conversation
  useEffect(() => {
    if (!user || !activeId) { setMessages([]); return; }
    let cancelled = false;
    const load = async () => {
      const { data: cv } = await supabase.from("conversations").select("user1_id, user1_cleared_at, user2_cleared_at").eq("id", activeId).maybeSingle();
      const cleared = cv ? (cv.user1_id === user.id ? cv.user1_cleared_at : cv.user2_cleared_at) : null;
      let q = supabase
        .from("direct_messages")
        .select("*")
        .eq("conversation_id", activeId);
      if (cleared) q = q.gt("created_at", cleared);
      const { data } = await q
        .order("created_at", { ascending: true })
        .limit(500);
      if (cancelled) return;
      setMessages((prev) => {
        const next = (data ?? []) as DM[];
        if (prev.length === next.length && prev[prev.length - 1]?.id === next[next.length - 1]?.id && prev.every((m, i) => m.read_at === next[i].read_at)) return prev;
        return next;
      });
      await supabase
        .from("direct_messages")
        .update({ read_at: new Date().toISOString() })
        .eq("conversation_id", activeId)
        .eq("recipient_id", user.id)
        .is("read_at", null);
    };
    load();
    // Realtime disabled for privacy; poll thread instead
    const iv = setInterval(load, 4000);
    return () => { cancelled = true; clearInterval(iv); };
  }, [activeId, user?.id]);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, activeId]);

  const activeConv = useMemo(() => convs.find((c) => c.id === activeId), [convs, activeId]);
  const other = activeConv && user
    ? profiles.get(activeConv.user1_id === user.id ? activeConv.user2_id : activeConv.user1_id)
    : null;

  const allOtherIds = Array.from(profiles.keys());
  const rolesMap = useUserRoles(allOtherIds);

  const sendMessage = async (content: string, kind: "text" | "gif" | "sticker") => {
    if (!user || !activeConv || !content) return false;
    setSending(true);
    const recipient = activeConv.user1_id === user.id ? activeConv.user2_id : activeConv.user1_id;
    const { data, error } = await supabase.from("direct_messages").insert({
      conversation_id: activeConv.id, sender_id: user.id, recipient_id: recipient, content, kind,
    }).select("*").single();
    setSending(false);
    if (error) { toast.error("No se pudo enviar el mensaje."); return false; }
    setMessages((prev) => [...prev, data as DM]);
    return true;
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    const txt = draft.trim();
    if (txt && (await sendMessage(txt, "text"))) setDraft("");
  };

  const sendGif = async () => {
    const url = gifUrl.trim();
    if (!isValidGifUrl(url)) return toast.error("Pega un enlace de GIF de Giphy o Tenor (https://media.giphy.com/... o https://media.tenor.com/...).");
    if (await sendMessage(url, "gif")) { setGifUrl(""); setPanel(null); }
  };

  const deleteMessage = async (id: string) => {
    if (!confirm("¿Eliminar este mensaje para los dos?")) return;
    const { error } = await supabase.from("direct_messages").delete().eq("id", id);
    if (error) return toast.error("No se pudo eliminar el mensaje.");
    setMessages((prev) => prev.filter((m) => m.id !== id));
  };

  const clearChat = async () => {
    if (!activeConv || !confirm("¿Eliminar este chat? Solo se borra para ti; si te escriben de nuevo, volverá a aparecer.")) return;
    const { error } = await supabase.rpc("clear_conversation", { _id: activeConv.id });
    if (error) return toast.error("No se pudo eliminar el chat.");
    setMenuOpen(false); setMessages([]); setActiveId(null);
    nav({ to: "/messages", search: {}, replace: true });
    toast.success("Chat eliminado");
    loadConversations();
  };

  if (authLoading || !user) {
    return <PageShell><div className="py-32 text-center text-muted-foreground"><Loader2 className="inline animate-spin" /></div></PageShell>;
  }

  return (
    <PageShell>
      <section className="py-12 px-4 sm:px-6">
        <SectionTitle eyebrow="// direct.messages" title="Mensajes privados" subtitle="Envía emojis, stickers y GIFs, y elimina mensajes o chats cuando quieras." />

        <div className="mx-auto max-w-6xl mt-6 glass rounded-2xl neon-border overflow-hidden grid md:grid-cols-[320px_1fr] min-h-[70vh]">
          {/* Sidebar */}
          <aside className={`border-r border-border/60 ${activeId ? "hidden md:flex" : "flex"} flex-col`}>
            <div className="p-4 border-b border-border/60">
              <h3 className="font-display font-bold text-sm uppercase tracking-widest text-neon-cyan">// chats</h3>
              <label className="mt-3 flex items-center gap-2 rounded-md bg-secondary/40 px-3 py-2"><Search className="h-4 w-4 text-muted-foreground" /><input aria-label="Buscar chats" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Buscar persona..." className="w-full bg-transparent text-sm outline-none" /></label>
            </div>
            {loading ? (
              <div className="p-6 text-center text-muted-foreground"><Loader2 className="inline animate-spin" /></div>
            ) : convs.length === 0 ? (
              <div className="p-6 text-center text-sm text-muted-foreground">
                Aún no tienes chats.<br/>
                Visita un perfil y pulsa <strong>Enviar mensaje</strong>.
              </div>
            ) : (
              <ul className="flex-1 overflow-y-auto">
                {convs.filter((c) => (profiles.get(c.user1_id === user.id ? c.user2_id : c.user1_id)?.username ?? "").toLowerCase().includes(query.trim().toLowerCase())).map((c) => {
                  const otherId = c.user1_id === user.id ? c.user2_id : c.user1_id;
                  const prof = profiles.get(otherId);
                  const unread = unreadByConv.get(c.id) ?? 0;
                  const roles = rolesMap.get(otherId);
                  const isPrem = roles?.includes("premium") || roles?.includes("founder");
                  return (
                    <li key={c.id}>
                      <button
                        onClick={() => { setActiveId(c.id); nav({ to: "/messages", search: { c: c.id }, replace: true }); }}
                        className={`w-full text-left flex items-start gap-3 p-3 hover:bg-secondary/60 transition-colors border-l-2 ${
                          activeId === c.id ? "border-neon-cyan bg-secondary/40" : "border-transparent"
                        }`}
                      >
                        <PremiumAvatarRing premium={isPrem}>
                          <div className="h-10 w-10 rounded-full bg-gradient-neon flex items-center justify-center overflow-hidden">
                            {prof?.avatar_url ? (
                              <img src={prof.avatar_url} alt="" className="h-full w-full object-cover" />
                            ) : <UserIcon className="h-5 w-5 text-primary-foreground" />}
                          </div>
                        </PremiumAvatarRing>
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <PremiumName premium={isPrem} className="text-sm truncate">
                              {prof?.username ?? "Usuario"}
                            </PremiumName>
                            <span className="text-[10px] text-muted-foreground shrink-0">{timeAgo(c.last_message_at)}</span>
                          </div>
                          <div className="text-xs text-muted-foreground truncate">{c.last_message_preview ?? "—"}</div>
                        </div>
                        {unread > 0 && (
                          <span className="shrink-0 inline-flex items-center justify-center min-w-[20px] h-5 px-1.5 rounded-full bg-neon-purple text-primary-foreground text-[10px] font-bold">
                            {unread}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </aside>

          {/* Thread */}
          <div className={`${activeId ? "flex" : "hidden md:flex"} flex-col min-h-[70vh]`}>
            {!activeConv ? (
              <div className="flex-1 flex flex-col items-center justify-center text-center p-8 text-muted-foreground">
                <MessageSquare className="h-12 w-12 mb-3 text-neon-cyan/60" />
                <p>Selecciona un chat para empezar.</p>
              </div>
            ) : (
              <>
                <header className="p-3 sm:p-4 border-b border-border/60 flex items-center gap-3">
                  <button onClick={() => { setActiveId(null); nav({ to: "/messages", search: {}, replace: true }); }} className="md:hidden p-1.5 rounded-md hover:bg-secondary/60">
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  {other && (
                    <Link to="/u/$username" params={{ username: other.username }} className="flex items-center gap-3 min-w-0 flex-1">
                      <PremiumAvatarRing premium={rolesMap.get(other.id)?.includes("premium") || rolesMap.get(other.id)?.includes("founder")}>
                        <div className="h-9 w-9 rounded-full bg-gradient-neon flex items-center justify-center overflow-hidden">
                          {other.avatar_url ? <img src={other.avatar_url} alt="" className="h-full w-full object-cover" /> : <UserIcon className="h-4 w-4 text-primary-foreground" />}
                        </div>
                      </PremiumAvatarRing>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <PremiumName premium={rolesMap.get(other.id)?.includes("premium") || rolesMap.get(other.id)?.includes("founder")} className="font-bold truncate">
                            {other.username}
                          </PremiumName>
                          {(() => { const t = topRank(rolesMap.get(other.id)); return t ? <RankBadge slug={t} size="xs" /> : null; })()}
                        </div>
                      </div>
                    </Link>
                  )}
                  <div className="relative shrink-0">
                    <button type="button" onClick={() => setMenuOpen((v) => !v)} aria-label="Opciones del chat" className="p-2 rounded-md hover:bg-secondary/60"><MoreVertical className="h-4 w-4" /></button>
                    {menuOpen && (
                      <div className="absolute right-0 top-full z-20 mt-1 w-48 rounded-lg border border-border bg-popover p-1 shadow-card">
                        <button type="button" onClick={clearChat} className="flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm text-destructive hover:bg-secondary"><Trash2 className="h-4 w-4" /> Eliminar chat</button>
                      </div>
                    )}
                  </div>
                </header>

                <div className="flex-1 overflow-y-auto p-4 space-y-2 bg-background/30">
                  {messages.map((m, i) => {
                    const mine = m.sender_id === user.id;
                    const day = new Date(m.created_at).toDateString();
                    const newDay = i === 0 || new Date(messages[i - 1].created_at).toDateString() !== day;
                    return (
                      <div key={m.id}>
                      {newDay && <div className="my-3 text-center text-[11px] text-muted-foreground">{new Date(m.created_at).toLocaleDateString([], { weekday: "long", day: "numeric", month: "short" })}</div>}
                      <div className={`group flex items-center gap-1 ${mine ? "justify-end" : "justify-start"}`}>
                        {mine && <button type="button" onClick={() => deleteMessage(m.id)} aria-label="Eliminar mensaje" className="p-1.5 rounded-md text-muted-foreground hover:text-destructive hover:bg-secondary/60"><Trash2 className="h-3.5 w-3.5" /></button>}
                        <div className={`max-w-[80%] px-3.5 py-2 rounded-2xl text-sm whitespace-pre-wrap break-words ${
                          m.kind !== "text" ? "bg-secondary/40 border border-border" : mine
                            ? "bg-gradient-to-br from-neon-purple to-neon-blue text-primary-foreground rounded-br-sm shadow-neon-purple"
                            : "glass border border-border rounded-bl-sm"
                        }`}>
                          {m.kind === "gif" ? (
                            <img src={m.content} alt="GIF" loading="lazy" className="max-h-60 w-auto max-w-full rounded-lg" />
                          ) : m.kind === "sticker" ? (
                            (() => { const st = stickerById(m.content); return <div className="flex flex-col items-center px-2 py-1"><span className="text-6xl leading-none" aria-hidden="true">{st?.emoji ?? "✨"}</span><span className="mt-1 font-display text-xs font-bold text-neon-cyan">{st?.label ?? "Sticker"}</span></div>; })()
                          ) : m.content}
                          <div className={`mt-1 text-[10px] opacity-70 ${mine ? "text-right" : ""}`}>
                            {new Date(m.created_at).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                            {mine && (m.read_at ? <CheckCheck aria-label="Leído" className="ml-1 inline h-3 w-3" /> : <Check aria-label="Enviado" className="ml-1 inline h-3 w-3" />)}
                          </div>
                        </div>
                      </div>
                      </div>
                    );
                  })}
                  <div ref={bottomRef} />
                </div>

                {panel && (
                  <div className="border-t border-border/60 bg-popover/80 p-3">
                    {panel === "emoji" && (
                      <div className="grid grid-cols-8 gap-1 sm:grid-cols-12">
                        {EMOJIS.map((em) => <button key={em} type="button" onClick={() => setDraft((d) => d + em)} className="rounded-md p-1.5 text-xl hover:bg-secondary" aria-label={`Emoji ${em}`}>{em}</button>)}
                      </div>
                    )}
                    {panel === "sticker" && (
                      <div className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                        {STICKERS.map((st) => <button key={st.id} type="button" disabled={sending} onClick={async () => { if (await sendMessage(st.id, "sticker")) setPanel(null); }} className="flex flex-col items-center rounded-lg border border-border p-2 hover:border-neon-cyan hover:bg-secondary"><span className="text-3xl" aria-hidden="true">{st.emoji}</span><span className="mt-1 text-[11px] font-bold">{st.label}</span></button>)}
                      </div>
                    )}
                    {panel === "gif" && (
                      <div className="grid gap-2">
                        <p className="text-xs text-muted-foreground">Busca un GIF en Giphy o Tenor, copia su enlace de imagen y pégalo aquí.</p>
                        <div className="flex gap-2">
                          <input aria-label="Enlace del GIF" value={gifUrl} onChange={(e) => setGifUrl(e.target.value)} placeholder="https://media.giphy.com/media/..." className="min-w-0 flex-1 rounded-md bg-secondary/40 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-neon-cyan/40" />
                          <button type="button" onClick={sendGif} disabled={sending || !gifUrl.trim()} className="rounded-md bg-gradient-neon px-4 text-sm font-bold text-primary-foreground disabled:opacity-50">Enviar GIF</button>
                        </div>
                        {isValidGifUrl(gifUrl) && <img src={gifUrl.trim()} alt="Vista previa del GIF" className="max-h-32 w-auto self-start rounded-md" />}
                      </div>
                    )}
                  </div>
                )}
                <form onSubmit={send} className="p-3 border-t border-border/60 flex items-end gap-1.5 sm:gap-2">
                  {([["emoji", Smile, "Emojis"], ["sticker", StickerIcon, "Stickers"], ["gif", Film, "GIF"]] as const).map(([k, Icon, label]) => (
                    <button key={k} type="button" onClick={() => setPanel((p) => (p === k ? null : k))} aria-label={label} aria-pressed={panel === k} className={`inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-full border ${panel === k ? "border-neon-cyan text-neon-cyan" : "border-border text-muted-foreground"} hover:text-foreground`}><Icon className="h-4 w-4" /></button>
                  ))}
                  <textarea
                    rows={1}
                    aria-label="Mensaje"
                    value={draft}
                    onChange={(e) => setDraft(e.target.value)}
                    onKeyDown={(e) => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); e.currentTarget.form?.requestSubmit(); } }}
                    maxLength={4000}
                    placeholder="Escribe un mensaje..."
                    className="min-w-0 flex-1 resize-none max-h-32 bg-secondary/40 rounded-2xl px-4 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-neon-cyan/40"
                  />
                  <button
                    type="submit"
                    disabled={sending || !draft.trim()}
                    className="inline-flex items-center justify-center h-10 w-10 rounded-full bg-gradient-neon text-primary-foreground shadow-neon-purple disabled:opacity-50"
                  >
                    <Send className="h-4 w-4" />
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      </section>
    </PageShell>
  );
}
