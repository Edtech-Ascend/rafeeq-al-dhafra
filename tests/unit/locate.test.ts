import { describe, expect, it } from "vitest";
import { failKey, locate } from "@/lib/locate";

const pos = (lat: number, lng: number) => ({ coords: { latitude: lat, longitude: lng } }) as GeolocationPosition;
const err = (code: number) => ({ code }) as GeolocationPositionError;

/** A fake Geolocation that answers each call from a list (a position, or an error code). */
function fake(answers: (GeolocationPosition | number)[]) {
  const calls: PositionOptions[] = [];
  const geo = {
    getCurrentPosition(ok: PositionCallback, fail: PositionErrorCallback, opts: PositionOptions) {
      calls.push(opts);
      const a = answers.shift()!;
      if (typeof a === "number") fail(err(a)); else ok(a);
    },
  } as unknown as Geolocation;
  return { geo, calls };
}

describe("locate", () => {
  it("returns the GPS fix", async () => {
    const { geo, calls } = fake([pos(23.1, 53.7)]);
    await expect(locate(geo)).resolves.toEqual({ lat: 23.1, lng: 53.7 });
    expect(calls).toHaveLength(1);
  });
  it("retries without GPS after a timeout (iPhone indoors)", async () => {
    const { geo, calls } = fake([3, pos(23.2, 53.8)]);
    await expect(locate(geo)).resolves.toEqual({ lat: 23.2, lng: 53.8 });
    expect(calls[1].enableHighAccuracy).toBe(false);
  });
  it("does not retry when permission is denied", async () => {
    const { geo, calls } = fake([1]);
    await expect(locate(geo)).rejects.toBe("denied");
    expect(calls).toHaveLength(1);
  });
  it("reports no fix when both tries fail", async () => {
    await expect(locate(fake([2, 3]).geo)).rejects.toBe("nofix");
  });
  it("reports unsupported without geolocation", async () => {
    await expect(locate(undefined)).rejects.toBe("unsupported");
  });
});

describe("failKey", () => {
  const iphone = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 Version/18.1 Mobile/15E148 Safari/604.1";
  const android = "Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/131.0 Mobile Safari/537.36";
  it("gives phone-specific steps when blocked", () => {
    expect(failKey("denied", iphone)).toBe("offIos");
    expect(failKey("denied", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Safari/605.1.15", 5)).toBe("offIos");
    expect(failKey("denied", android)).toBe("offAndroid");
    expect(failKey("denied", "Mozilla/5.0 (Windows NT 10.0) Chrome/131.0")).toBe("offOther");
  });
  it("asks to turn location on when the phone found no fix", () => {
    expect(failKey("nofix", iphone)).toBe("noFix");
    expect(failKey("unsupported", android)).toBe("noFix");
  });
});
