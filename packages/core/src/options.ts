import { ext } from "./browser";
import { cardDetails, orderedCards } from "./card-view";
import { clearCachedCards } from "./storage";
import { encryptCards, decryptCards } from "./crypto";
import type { Card, Mode, Vault } from "./cards";

const $ = (id: string): HTMLElement => {
  const el = document.getElementById(id);
  if (!el) throw new Error("Missing element #" + id);
  return el;
};

let mode: Mode = "plain";
let cards: Card[] = [];
let defaultCardId: string | null = null;
let password: string | null = null;

function show(id: string): void {
  $(id).classList.remove("hidden");
}

function hide(id: string): void {
  $(id).classList.add("hidden");
}

function setMsg(id: string, text: string, isError: boolean): void {
  const el = $(id);
  el.textContent = text || "";
  el.style.color = isError ? "var(--danger)" : "var(--accent)";
}

async function init(): Promise<void> {
  const data = await ext.storage.local.get(["mode", "cards", "vault", "defaultCardId"]);
  mode = data.mode === "encrypted" ? "encrypted" : "plain";
  defaultCardId = (data.defaultCardId as string | null) ?? null;

  if (mode === "encrypted") {
    hide("main-view");
    show("lock-view");
    return;
  }

  cards = (data.cards as Card[] | undefined) ?? [];
  showMain();
}

function showMain(): void {
  show("main-view");
  hide("lock-view");
  renderPasswordSection();
  render();
}

function render(): void {
  const list = $("cardList");
  list.innerHTML = "";

  if (cards.length) {
    hide("noCards");
    for (const [index, card] of orderedCards(cards, defaultCardId).entries()) {
      const isDefault = index === 0;
      const el = document.createElement("div");
      el.className = "saved";
      const actions = document.createElement("details");
      actions.className = "card-actions";
      const summary = document.createElement("summary");
      summary.textContent = "•••";
      summary.setAttribute("aria-label", `Manage card ending ${card.cardNumber.slice(-4)}`);
      const menu = document.createElement("div");
      actions.append(summary, menu);
      for (const action of isDefault ? ["delete"] : ["default", "delete"]) {
        const button = document.createElement("button");
        button.dataset.action = action;
        button.dataset.id = card.id;
        button.textContent = action === "default" ? "Set default" : "Delete";
        menu.append(button);
      }
      el.append(cardDetails(card, index), actions);
      list.appendChild(el);
    }
  } else {
    show("noCards");
  }

  const banner = $("security-banner");
  $("password-state").textContent = mode === "encrypted" ? "Enabled" : "Off";
  if (mode === "encrypted") {
    banner.textContent = ext.storage.session
      ? "Encryption is on. Unlocked cards stay in memory."
      : "Encryption is on. Unlocking saves a plaintext copy locally for 30 minutes. Lock the vault to remove it immediately. Expired copies are removed on next access.";
  } else {
    banner.textContent = "Encryption is OFF — cards are stored unencrypted on disk. Consider setting a master password below.";
  }

}

function renderPasswordSection(): void {
  const sec = $("password-section");
  if (mode === "plain") {
    sec.innerHTML =
      '<label for="newPassword">Set master password (recommended)</label>' +
      '<input id="newPassword" type="password" placeholder="At least 8 characters" autocomplete="new-password" />' +
      '<label for="confirmPassword">Confirm password</label>' +
      '<input id="confirmPassword" type="password" placeholder="Re-enter password" autocomplete="new-password" />' +
      '<button class="primary" id="enableEnc">Enable encryption</button>' +
      '<span class="msg" id="pwMsg"></span>' +
      '<div class="hint">Encrypts your saved cards on disk with AES-256-GCM. You\'ll unlock with this password when filling.</div>';
    $("enableEnc").addEventListener("click", enableEncryption);
  } else {
    sec.innerHTML =
      '<label for="curPassword">Current password</label>' +
      '<input id="curPassword" type="password" autocomplete="current-password" />' +
      '<label for="newPassword2">New password</label>' +
      '<input id="newPassword2" type="password" placeholder="At least 8 characters" autocomplete="new-password" />' +
      '<label for="confirmPassword2">Confirm new password</label>' +
      '<input id="confirmPassword2" type="password" autocomplete="new-password" />' +
      '<button class="primary" id="changePw">Change password</button>' +
      '<span class="msg" id="pwMsg"></span>' +
      '<label for="curPasswordRemove">Current password (to remove encryption)</label>' +
      '<input id="curPasswordRemove" type="password" autocomplete="current-password" />' +
      '<button class="ghost danger" id="removePw">Remove password (store unencrypted)</button>' +
      '<span class="msg" id="rmMsg"></span>';
    $("changePw").addEventListener("click", changePassword);
    $("removePw").addEventListener("click", removePassword);
  }
}

async function persist(): Promise<void> {
  await clearCachedCards();

  if (mode === "encrypted") {
    if (password === null) {
      throw new Error("Password required to persist an encrypted vault");
    }
    const vault = await encryptCards(cards, password);
    await ext.storage.local.set({ mode, vault, defaultCardId });
    await ext.storage.local.remove("cards");
  } else {
    await ext.storage.local.set({ mode, cards, defaultCardId });
    await ext.storage.local.remove("vault");
  }
}

function formatExpiry(value: string): string {
  const d = value.replace(/\D/g, "").slice(0, 4);
  return d.length <= 2 ? d : d.slice(0, 2) + "/" + d.slice(2);
}

$("expiry").addEventListener("input", (e) => {
  const el = e.target as HTMLInputElement;
  el.value = formatExpiry(el.value);
});

$("unlockBtn").addEventListener("click", async () => {
  const pwd = ($("lockPassword") as HTMLInputElement).value;
  const { vault } = await ext.storage.local.get("vault");
  try {
    cards = await decryptCards(vault as Vault, pwd);
    password = pwd;
    ($("lockPassword") as HTMLInputElement).value = "";
    setMsg("lockMsg", "", false);
    showMain();
  } catch {
    setMsg("lockMsg", "Wrong password.", true);
  }
});

$("lockPassword").addEventListener("keydown", (e) => {
  if ((e as KeyboardEvent).key === "Enter") $("unlockBtn").click();
});

$("addBtn").addEventListener("click", async () => {
  const label = ($("label") as HTMLInputElement).value.trim();
  const cardNumber = ($("cardNumber") as HTMLInputElement).value.replace(/\D/g, "");
  const name = ($("name") as HTMLInputElement).value.trim();
  const expiry = ($("expiry") as HTMLInputElement).value.trim();

  if (cardNumber.length < 13 || cardNumber.length > 19) {
    return setMsg("addMsg", "Card number must be 13\u201319 digits.", true);
  }
  if (!name) return setMsg("addMsg", "Please enter the name on the card.", true);
  if (!/^\d{2}\/\d{2}$/.test(expiry)) {
    return setMsg("addMsg", "Expiry must be MM/YY.", true);
  }

  const id = crypto.randomUUID();

  cards.push({ id, label, cardNumber, name, expiry });
  if (!defaultCardId) defaultCardId = id;

  ($("label") as HTMLInputElement).value = "";
  ($("cardNumber") as HTMLInputElement).value = "";
  ($("name") as HTMLInputElement).value = "";
  ($("expiry") as HTMLInputElement).value = "";
  await persist();
  render();
  setMsg("addMsg", "Card saved.", false);
});

document.addEventListener("click", (event) => {
  for (const menu of Array.from(document.querySelectorAll<HTMLDetailsElement>(".card-actions[open]"))) {
    if (!menu.contains(event.target as Node)) menu.open = false;
  }
});

$("cardList").addEventListener("click", async (e) => {
  const btn = (e.target as HTMLElement).closest("button");
  if (!btn) return;
  const id = btn.dataset.id;
  if (!id) return;

  if (btn.dataset.action === "delete") {
    if (!confirm("Delete this saved card?")) return;
    cards = cards.filter((c) => c.id !== id);
    if (defaultCardId === id) defaultCardId = cards.length ? cards[0].id : null;
    await persist();
    render();
  } else if (btn.dataset.action === "default") {
    defaultCardId = id;
    await persist();
    render();
  }
});

async function enableEncryption(): Promise<void> {
  const p = ($("newPassword") as HTMLInputElement).value;
  const c = ($("confirmPassword") as HTMLInputElement).value;
  if (p.length < 8) return setMsg("pwMsg", "Password must be at least 8 characters.", true);
  if (p !== c) return setMsg("pwMsg", "Passwords do not match.", true);
  password = p;
  mode = "encrypted";
  await persist();
  renderPasswordSection();
  setMsg("pwMsg", "Encryption enabled.", false);
  render();
}

async function changePassword(): Promise<void> {
  const cur = ($("curPassword") as HTMLInputElement).value;
  const p = ($("newPassword2") as HTMLInputElement).value;
  const c = ($("confirmPassword2") as HTMLInputElement).value;
  const { vault } = await ext.storage.local.get("vault");
  try {
    await decryptCards(vault as Vault, cur);
  } catch {
    return setMsg("pwMsg", "Current password is incorrect.", true);
  }
  if (p.length < 8) return setMsg("pwMsg", "Password must be at least 8 characters.", true);
  if (p !== c) return setMsg("pwMsg", "Passwords do not match.", true);
  password = p;
  await persist();
  renderPasswordSection();
  setMsg("pwMsg", "Password changed.", false);
  render();
}

async function removePassword(): Promise<void> {
  const cur = ($("curPasswordRemove") as HTMLInputElement).value;
  const { vault } = await ext.storage.local.get("vault");
  try {
    await decryptCards(vault as Vault, cur);
  } catch {
    return setMsg("rmMsg", "Current password is incorrect.", true);
  }
  mode = "plain";
  password = null;
  await persist();
  renderPasswordSection();
  setMsg("pwMsg", "Password removed. Cards stored unencrypted.", false);
  render();
}

void init();
