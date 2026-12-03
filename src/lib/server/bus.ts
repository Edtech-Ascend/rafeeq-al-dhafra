import "server-only";
import { EventEmitter } from "node:events";

// In-process pub/sub for live updates. One container serves the app,
// so this is enough; swap for Redis if we ever run several instances.
const g = globalThis as unknown as { __rafeeqBus?: EventEmitter };
export const bus: EventEmitter = (g.__rafeeqBus ??= Object.assign(new EventEmitter(), {}).setMaxListeners(0));

export const chatChannel = (chatId: number) => `chat:${chatId}`;
export const userChannel = (userId: number) => `user:${userId}`;

/** New or taken help requests, for every local person who can help. */
export const HELP_CHANNEL = "help";
