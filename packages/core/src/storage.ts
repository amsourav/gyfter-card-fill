import { ext } from "./browser";
import type { Card } from "./cards";

const CACHE_KEY = "unlockedCards";
const FALLBACK_KEY = "__unlockedCards";
const FALLBACK_TTL_MS = 30 * 60 * 1000;

const hasSessionStorage = ext.storage.session != null;

type CacheEntry = { cards: Card[]; expiresAt: number };

export async function getCachedCards(): Promise<Card[] | undefined> {
  if (hasSessionStorage) {
    const result = await ext.storage.session!.get(CACHE_KEY);
    return result[CACHE_KEY] as Card[] | undefined;
  }
  const raw = await ext.storage.local.get(FALLBACK_KEY);
  const entry = raw[FALLBACK_KEY] as CacheEntry | undefined;
  if (!entry) return undefined;
  if (!(entry.expiresAt > Date.now())) {
    await ext.storage.local.remove(FALLBACK_KEY);
    return undefined;
  }
  return entry.cards;
}

export async function setCachedCards(cards: Card[]): Promise<void> {
  if (hasSessionStorage) {
    await ext.storage.session!.set({ [CACHE_KEY]: cards });
    return;
  }
  await ext.storage.local.set({
    [FALLBACK_KEY]: { cards, expiresAt: Date.now() + FALLBACK_TTL_MS },
  });
}

export async function clearCachedCards(): Promise<void> {
  if (hasSessionStorage) {
    await ext.storage.session!.remove(CACHE_KEY);
    return;
  }
  await ext.storage.local.remove(FALLBACK_KEY);
}
