import { describe, expect, it } from "vitest";
import { getMessages } from "@/lib/i18n";
import { HOME_TOUR, TOPICS, fold, searchTopics } from "@/lib/guide";

const en = getMessages("en").guide;
const ar = getMessages("ar").guide;

describe("in-app guide", () => {
  it("every topic and step has text in English and Arabic", () => {
    for (const t of TOPICS) {
      for (const key of [`${t.id}_t`, `${t.id}_k`, ...t.steps.map((s) => s.key)]) {
        expect(en[key as keyof typeof en], key).toBeTruthy();
        expect(ar[key as keyof typeof ar], key).toBeTruthy();
      }
    }
    for (const s of HOME_TOUR) expect(ar[s.key as keyof typeof ar]).toBeTruthy();
  });

  it("finds the right topic from a plain question", () => {
    expect(searchTopics("how do I call an ambulance", en, en)[0].id).toBe("sos");
    expect(searchTopics("where is the nearest mosque", en, en)[0].id).toBe("find");
    expect(searchTopics("book a camel ride", en, en)[0].id).toBe("book");
  });

  it("understands Arabic with or without hamza and tashkeel", () => {
    expect(fold("إسْعاف")).toBe("اسعاف");
    expect(searchTopics("كيف أطلب الإسعاف", ar, en)[0].id).toBe("sos");
    expect(searchTopics("أريد أن أحجز رحلة صحراء", ar, en)[0].id).toBe("book");
    expect(searchTopics("كيف أغير اللغة", ar, en)[0].id).toBe("lang");
  });

  it("English keywords still work in another language, and nonsense finds nothing", () => {
    expect(searchTopics("sos", ar, en)[0].id).toBe("sos");
    expect(searchTopics("qqqzzz", en, en)).toEqual([]);
    expect(searchTopics("", en, en)).toHaveLength(TOPICS.length);
  });
});
