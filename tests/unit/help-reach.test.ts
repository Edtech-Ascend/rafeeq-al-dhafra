import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

beforeAll(() => {
  process.env.DB_PATH = ":memory:";
  process.env.SEED = "off";
});
afterEach(() => vi.unstubAllGlobals());

describe("help requests reach the right local people", () => {
  it("sends only to approved, matching locals, alerts their phones and records who saw and accepted it", async () => {
    const { db } = await import("@/lib/server/db");
    const help = await import("@/lib/server/help");
    const add = (name: string, phone: string, roles: string[], approved: number) =>
      Number(db().prepare("INSERT INTO users (name, phone, pin_hash, roles, approved) VALUES (?, ?, 'x', ?, ?)")
        .run(name, phone, JSON.stringify(roles), approved).lastInsertRowid);
    const visitor = add("Ravi", "0501000001", ["visitor"], 0);
    const guide = add("Saeed", "0501000002", ["guide"], 1);
    const waiting = add("Ali", "0501000003", ["guide"], 0); // not approved yet
    const cook = add("Mariam", "0501000004", ["kitchen"], 1); // other service
    const banned = add("X", "0501000005", ["guide"], 1);
    db().prepare("UPDATE users SET banned = 1 WHERE id = ?").run(banned);
    db().prepare("INSERT INTO push_subs (endpoint, user_id) VALUES (?, ?)").run("https://fcm.googleapis.com/fcm/send/g1", guide);

    const posts: string[] = [];
    vi.stubGlobal("fetch", vi.fn(async (url: string) => { posts.push(url); return new Response(null, { status: 201 }); }));

    expect(help.matchingHelpers(visitor, "guide")).toEqual([guide]);
    const id = help.createHelp(visitor, "guide", "Moreeb at 4", "en", null, null);
    const sent = help.sendHelp(id);
    expect(sent.recipients).toBe(1);
    await sent.done;
    expect(posts).toEqual(["https://fcm.googleapis.com/fcm/send/g1"]);
    expect(help.helpNews(guide).asks).toBe(1);
    expect(help.reachOf([id]).get(id)).toEqual({ sent: 1, phones: 1, seen: 0 });

    help.markSeenByHelper(guide, [id]);
    expect(help.helpNews(guide).asks).toBe(0);
    expect(help.reachOf([id]).get(id)?.seen).toBe(1);

    const team = help.helpForTeam().find((h) => h.id === id)!;
    expect(team.recipients).toMatchObject([{ user_id: guide, phones: 1, delivered: 1 }]);
    expect(team.recipients[0].seen_at).not.toBeNull();

    // Accepting tells the visitor until they open the Help page.
    expect(help.acceptHelp({ id: guide, roles: ["guide"], approved: true }, id)).not.toBeNull();
    expect(help.helpNews(visitor).accepted).toBe(1);
    help.markSeenByVisitor(visitor);
    expect(help.helpNews(visitor).accepted).toBe(0);
    void waiting; void cook;
  });

  it("records a request nobody can take, so the team sees 'No match'", async () => {
    const { db } = await import("@/lib/server/db");
    const help = await import("@/lib/server/help");
    const v = Number(db().prepare("INSERT INTO users (name, phone, pin_hash) VALUES ('V', '0501000009', 'x')").run().lastInsertRowid);
    const id = help.createHelp(v, "photo", "", "en", null, null);
    expect(help.sendHelp(id).recipients).toBe(0);
    expect(help.helpForTeam().find((h) => h.id === id)!.recipients).toEqual([]);
  });
});
