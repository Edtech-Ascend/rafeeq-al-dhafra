/**
 * In-app guide: "how do I…" topics, each a short list of steps.
 * A step with `at` points at an element marked data-guide="<at>" on the topic's page;
 * "Show me" opens that page and lights those elements one by one.
 */
export type GuideStep = { key: string; at?: string };
export type GuideTopic = { id: string; page: string; steps: GuideStep[] };
export type GuideText = Record<string, string>;

const s = (id: string, ats: (string | undefined)[]): GuideStep[] => ats.map((at, i) => ({ key: `${id}_${i + 1}`, at }));

export const TOPICS: GuideTopic[] = [
  { id: "find", page: "/map", steps: s("find", ["search", "map-chips", "map"]) },
  { id: "help", page: "/help", steps: s("help", ["help-kinds", undefined, "tab-chat"]) },
  { id: "talk", page: "/talk", steps: s("talk", ["talk-them", "talk-me", "talk-type"]) },
  { id: "shop", page: "/map?kind=shop", steps: s("shop", ["map-list", undefined, undefined]) },
  { id: "book", page: "/map", steps: s("book", ["map-list", undefined, "tab-bookings"]) },
  { id: "chat", page: "/chat", steps: s("chat", ["tab-chat", undefined]) },
  { id: "sos", page: "/sos", steps: s("sos", ["sos-numbers", "sos-picker", "sos-btn"]) },
  { id: "lang", page: "/", steps: s("lang", ["lang"]) },
  { id: "join", page: "/", steps: s("join", ["join", undefined]) },
];

/** The home tour after the welcome cards. */
export const HOME_TOUR: GuideStep[] = s("home", ["explore", "help", "talk", "sos-btn", "guide"]);

/** Pages that show a one-time "first time here?" tip, with the topic it starts. */
export const PAGE_TIPS: Record<string, string> = { "/map": "find", "/help": "help", "/talk": "talk", "/chat": "chat", "/sos": "sos" };

/** Fold case, Arabic diacritics and letter variants so "إسعاف" finds "اسعاف". */
export function fold(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ًͯ-ٰٟـ]/g, "")
    .replace(/[أإآٱ]/g, "ا")
    .replace(/ى/g, "ي")
    .replace(/ة/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ئ/g, "ي")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** Text a topic can be found by: its title, steps and keywords in the visitor's language, plus English keywords. */
function haystack(topic: GuideTopic, text: GuideText, english: GuideText): string {
  const parts = [text[`${topic.id}_t`], text[`${topic.id}_k`], english[`${topic.id}_t`], english[`${topic.id}_k`], ...topic.steps.map((st) => text[st.key])];
  return ` ${fold(parts.filter(Boolean).join(" "))} `;
}

/** Topics that match the question, best first. Empty question = all topics. */
export function searchTopics(query: string, text: GuideText, english: GuideText, topics = TOPICS): GuideTopic[] {
  const words = fold(query).split(" ").filter((w) => w.length > 1 || /\p{N}/u.test(w));
  if (words.length === 0) return topics;
  return topics
    .map((topic) => {
      const hay = haystack(topic, text, english);
      const title = fold(text[`${topic.id}_t`] ?? "");
      let score = 0;
      for (const word of words) {
        // Arabic "ال" may be on either side: "الإسعاف" finds "إسعاف" and the other way round.
        const w = word.length > 4 ? word.replace(/^ال/, "") : word;
        // Whole word counts more than a word start.
        if (hay.includes(` ${w} `) || hay.includes(` ال${w} `)) score += 3;
        else if (hay.includes(` ${w}`) || hay.includes(` ال${w}`)) score += 2;
        else if (w.length > 3 && hay.includes(w)) score += 1;
        if (title.includes(w)) score += 1;
      }
      return { topic, score };
    })
    .filter((x) => x.score > 0)
    .sort((a, b) => b.score - a.score)
    .map((x) => x.topic);
}
