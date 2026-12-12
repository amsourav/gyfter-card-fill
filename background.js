const MENU_ID = "gyftr-fill-card";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: MENU_ID,
    title: "Fill card details",
    contexts: ["page"],
    documentUrlPatterns: ["https://pay.gyftr.com/*"],
  });
});

async function notify(tabId, message) {
  try {
    await chrome.tabs.sendMessage(tabId, { type: "NOTIFY", message });
  } catch (e) {
    /* content script not available — ignore */
  }
}

async function getCardsForFill() {
  const { mode } = await chrome.storage.local.get("mode");
  if (mode === "encrypted") {
    const s = await chrome.storage.session.get("unlockedCards");
    if (!s.unlockedCards) return { locked: true, cards: [] };
    return { locked: false, cards: s.unlockedCards };
  }
  const r = await chrome.storage.local.get("cards");
  return { locked: false, cards: r.cards || [] };
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId !== MENU_ID || !tab || tab.id == null) return;

  const { locked, cards } = await getCardsForFill();
  if (locked) {
    await notify(
      tab.id,
      "Vault is locked — click the extension icon to unlock and choose a card."
    );
    return;
  }

  const { defaultCardId } = await chrome.storage.local.get("defaultCardId");
  const card = cards.find((c) => c.id === defaultCardId) || cards[0];
  if (!card) {
    await notify(tab.id, "No cards saved. Add one in the extension options.");
    return;
  }

  try {
    await chrome.tabs.sendMessage(tab.id, { type: "FILL_CARD", card });
  } catch (e) {
    /* content script not available — ignore */
  }
});
