import { ext, openOptionsPage } from "./browser";
import { cardDetails } from "./card-view";
import { getCachedCards, setCachedCards, clearCachedCards } from "./storage";
import { decryptCards } from "./crypto";
import type { Card, Vault } from "./cards";

const $ = (id: string): HTMLElement => {
  const el = document.getElementById(id);
  if (!el) throw new Error("Missing element #" + id);
  return el;
};

let isEncrypted = false;

function hide(el: HTMLElement): void {
  el.classList.add("hidden");
}

function show(el: HTMLElement): void {
  el.classList.remove("hidden");
}

async function loadState(): Promise<void> {
  const { mode } = await ext.storage.local.get("mode");
  isEncrypted = mode === "encrypted";

  if (isEncrypted) {
    const cached = await getCachedCards();
    if (!cached) return renderLock();
    return renderList(cached);
  }

  const result = await ext.storage.local.get("cards");
  renderList((result.cards as Card[] | undefined) ?? []);
}

function renderLock(): void {
  hide($("list-view"));
  show($("lock-view"));
  $("lock-error").textContent = "";
  $("password").focus();
}

function renderList(cards: Card[]): void {
  hide($("lock-view"));
  show($("list-view"));
  $("list-error").textContent = "";
  $("list-error").classList.add("hidden");

  const list = $("card-list");
  list.innerHTML = "";

  if (!cards.length) {
    show($("empty-view"));
    hide($("lock"));
    return;
  }

  hide($("empty-view"));
  $("lock").style.display = isEncrypted ? "" : "none";

  for (const card of cards) {
    const row = document.createElement("div");
    row.className = "card";
    row.append(cardDetails(card));
    row.addEventListener("click", () => fillCard(card));
    list.appendChild(row);
  }
}

async function fillCard(card: Card): Promise<void> {
  const [tab] = await ext.tabs.query({ active: true, currentWindow: true });
  if (!tab || tab.id == null) return;

  try {
    await ext.tabs.sendMessage(tab.id, { type: "FILL_CARD", card });
    window.close();
  } catch {
    $("list-error").textContent =
      "Open pay.gyftr.com in this tab first.";
    $("list-error").classList.remove("hidden");
  }
}

$("unlock").addEventListener("click", async () => {
  const pwd = ($("password") as HTMLInputElement).value;
  const { vault } = await ext.storage.local.get("vault");
  try {
    const cards = await decryptCards(vault as Vault, pwd);
    await setCachedCards(cards);
    ($("password") as HTMLInputElement).value = "";
    renderList(cards);
  } catch {
    $("lock-error").textContent = "Wrong password.";
  }
});

$("password").addEventListener("keydown", (e) => {
  if ((e as KeyboardEvent).key === "Enter") $("unlock").click();
});

$("lock").addEventListener("click", async () => {
  await clearCachedCards();
  loadState();
});

$("manage").addEventListener("click", (e) => {
  e.preventDefault();
  void openOptionsPage();
});

$("add-first").addEventListener("click", () => void openOptionsPage());

void loadState();
