import { ext } from "./browser";
import { getCachedCards } from "./storage";
import type { Card } from "./cards";

const MENU_ID = "card-autofill-fill";

ext.runtime.onInstalled.addListener(() => {
  ext.contextMenus?.create({
    id: MENU_ID,
    title: "Fill card details",
    contexts: ["page"],
    documentUrlPatterns: ["https://pay.gyftr.com/*"],
  });
});

async function notify(tabId: number, message: string): Promise<void> {
  try {
    await ext.tabs.sendMessage(tabId, { type: "NOTIFY", message });
  } catch {
    // Content script not available; ignore.
  }
}

async function getCardsForFill(): Promise<{ locked: boolean; cards: Card[] }> {
  const { mode } = await ext.storage.local.get("mode");
  if (mode === "encrypted") {
    const cached = await getCachedCards();
    if (!cached) return { locked: true, cards: [] };
    return { locked: false, cards: cached };
  }
  const result = await ext.storage.local.get("cards");
  return { locked: false, cards: (result.cards as Card[] | undefined) ?? [] };
}

ext.contextMenus?.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID) return;
  const tabId = tab?.id;
  if (tabId == null) return;

  const { locked, cards } = await getCardsForFill();
  if (locked) {
    await notify(
      tabId,
      "Vault is locked — click the extension icon to unlock and choose a card."
    );
    return;
  }

  const { defaultCardId } = await ext.storage.local.get("defaultCardId");
  const card =
    cards.find((c) => c.id === defaultCardId) ?? cards[0];
  if (!card) {
    await notify(tabId, "No cards saved. Add one in the extension options.");
    return;
  }

  try {
    await ext.tabs.sendMessage(tabId, { type: "FILL_CARD", card });
  } catch {
    // Content script not available; ignore.
  }
});
