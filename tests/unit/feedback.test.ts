import { describe, expect, it } from "vitest";
import { feedbackCsv, videoType, type Feedback } from "@/lib/server/feedback";

describe("tester feedback", () => {
  it("knows phone videos by their first bytes, not their name", () => {
    const mp4 = new Uint8Array([0, 0, 0, 0x18, ...Buffer.from("ftypisom")]);
    const mov = new Uint8Array([0, 0, 0, 0x14, ...Buffer.from("ftypqt  ")]);
    expect(videoType(mp4)).toBe("mp4");
    expect(videoType(mov)).toBe("mov");
    expect(videoType(new Uint8Array([0x1a, 0x45, 0xdf, 0xa3, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe("webm");
    expect(videoType(new Uint8Array(Buffer.from("<html><script>x")))).toBeNull();
  });

  it("exports a spreadsheet that keeps Arabic, commas and quotes intact", () => {
    const row: Feedback = { id: 1, name: "محمد", who: 'Resident, "Liwa"', tried: "map,talk", stars: 5, text: "ممتاز", contact: "", media: "a".repeat(24) + ".mp4", media_kind: "video", lang: "ar", status: "shown", created_at: "2026-12-10 12:00:00" };
    const csv = feedbackCsv([row], "https://x.test");
    expect(csv.startsWith("﻿id,")).toBe(true);
    expect(csv).toContain('"Resident, ""Liwa"""');
    expect(csv).toContain('"محمد"');
    expect(csv).toContain(`https://x.test/api/feedback/media/${"a".repeat(24)}.mp4`);
  });
});
