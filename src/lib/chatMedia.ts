export const EMOJIS = ["😀","😂","🤣","😍","😎","🤔","😭","😡","👍","👎","🙏","👏","🔥","💯","❤️","💜","💙","✨","⚡","🎮","🕹️","💻","🤖","🚀","🏆","👑","💎","🎉","😴","👀","💀","🫡"];

export type Sticker = { id: string; emoji: string; label: string };
export const STICKERS: Sticker[] = [
  { id: "gg", emoji: "🎮", label: "GG" },
  { id: "victory", emoji: "🏆", label: "¡Victoria!" },
  { id: "fire", emoji: "🔥", label: "En llamas" },
  { id: "nexus", emoji: "🤖", label: "NEXUS aprueba" },
  { id: "levelup", emoji: "⚡", label: "Level up" },
  { id: "crown", emoji: "👑", label: "Rey del lobby" },
  { id: "rocket", emoji: "🚀", label: "Al despegue" },
  { id: "bug", emoji: "🐞", label: "Bug encontrado" },
  { id: "love", emoji: "💜", label: "Te quiero bro" },
  { id: "lol", emoji: "😂", label: "JAJAJA" },
  { id: "wait", emoji: "⏳", label: "Cargando..." },
  { id: "rip", emoji: "💀", label: "F" },
];
export const stickerById = (id: string) => STICKERS.find((s) => s.id === id);

const GIF_RE = /^https:\/\/(media[0-9]*\.giphy\.com|i\.giphy\.com|media[0-9]*\.tenor\.com|c\.tenor\.com)\/\S+$/;
export const isValidGifUrl = (url: string) => url.length <= 500 && GIF_RE.test(url.trim());
