const $ = (id) => document.getElementById(id);

let mode = "plain";
let cards = [];
let defaultCardId = null;
let password = null; // held in memory only while the vault is unlocked

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

function show(id) {
  $(id).classList.remove("hidden");
}
function hide(id) {
  $(id).classList.add("hidden");
}

function setMsg(id, text, isError) {
  const el = $(id);
  el.textContent = text || "";
  el.style.color = isError ? "#dc3545" : "#198754";
}

async function init() {
  const data = await chrome.storage.local.get(["mode", "cards", "vault", "defaultCardId"]);
  mode = data.mode || "plain";
  defaultCardId = data.defaultCardId || null;

  if (mode === "encrypted") {
    hide("main-view");
    show("lock-view");
    return;
  }

  cards = data.cards || [];
  showMain();
}

function showMain() {
  show("main-view");
  hide("lock-view");
  render();
}

function render() {
  const list = $("cardList");
  list.innerHTML = "";

  if (cards.length) {
    hide("noCards");
    for (const card of cards) {
      const isDefault = card.id === defaultCardId;
      const label = card.label || "Card ending " + card.cardNumber.slice(-4);
      const el = document.createElement("div");
      el.className = "card";
      el.innerHTML =
        '<div class="card-head"><div><strong>' + escapeHtml(label) + "</strong> " +
        (isDefault ? '<span class="badge">Default</span>' : "") +
        '<div class="meta">•••• ' + card.cardNumber.slice(-4) + " • " +
        escapeHtml(card.name) + " • " + escapeHtml(card.expiry) + "</div></div>" +
        '<div class="card-actions">' +
        (!isDefault ? '<button data-action="default" data-id="' + card.id + '">Set default</button>' : "") +
        '<button data-action="delete" data-id="' + card.id + '">Delete</button>' +
        "</div></div>";
      list.appendChild(el);
    }
  } else {
    show("noCards");
  }

  const banner = $("security-banner");
  if (mode === "encrypted") {
    banner.textContent = "Encryption is ON — cards are stored encrypted on disk and unlocked only in memory.";
    banner.className = "banner on";
  } else {
    banner.textContent = "Encryption is OFF — cards are stored unencrypted on disk. Consider setting a master password below.";
    banner.className = "banner off";
  }

  renderPasswordSection();
}

function renderPasswordSection() {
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

async function persist() {
  // Any change invalidates the in-memory unlock so the popup re-reads fresh data.
  await chrome.storage.session.remove("unlockedCards");

  if (mode === "encrypted") {
    const vault = await CardCrypto.encrypt(cards, password);
    await chrome.storage.local.set({ mode, vault, defaultCardId });
    await chrome.storage.local.remove("cards");
  } else {
    await chrome.storage.local.set({ mode, cards, defaultCardId });
    await chrome.storage.local.remove("vault");
  }
}

function formatExpiry(value) {
  const d = value.replace(/\D/g, "").slice(0, 4);
  return d.length <= 2 ? d : d.slice(0, 2) + "/" + d.slice(2);
}

$("expiry").addEventListener("input", (e) => {
  e.target.value = formatExpiry(e.target.value);
});

$("unlockBtn").addEventListener("click", async () => {
  const pwd = $("lockPassword").value;
  const { vault } = await chrome.storage.local.get("vault");
  try {
    cards = await CardCrypto.decrypt(vault, pwd);
    password = pwd;
    $("lockPassword").value = "";
    setMsg("lockMsg", "", false);
    showMain();
  } catch (e) {
    setMsg("lockMsg", "Wrong password.", true);
  }
});

$("lockPassword").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("unlockBtn").click();
});

$("addBtn").addEventListener("click", async () => {
  const label = $("label").value.trim();
  const cardNumber = $("cardNumber").value.replace(/\D/g, "");
  const name = $("name").value.trim();
  const expiry = $("expiry").value.trim();

  if (cardNumber.length < 13 || cardNumber.length > 19) return setMsg("addMsg", "Card number must be 13\u201319 digits.", true);
  if (!name) return setMsg("addMsg", "Please enter the name on the card.", true);
  if (!/^\d{2}\/\d{2}$/.test(expiry)) return setMsg("addMsg", "Expiry must be MM/YY.", true);

  const id = crypto.randomUUID
    ? crypto.randomUUID()
    : "c" + Date.now() + Math.random().toString(16).slice(2);

  cards.push({ id, label, cardNumber, name, expiry });
  if (!defaultCardId) defaultCardId = id;

  $("label").value = "";
  $("cardNumber").value = "";
  $("name").value = "";
  $("expiry").value = "";
  setMsg("addMsg", "", false);

  await persist();
  render();
});

$("cardList").addEventListener("click", async (e) => {
  const btn = e.target.closest("button");
  if (!btn) return;
  const id = btn.dataset.id;

  if (btn.dataset.action === "delete") {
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

async function enableEncryption() {
  const p = $("newPassword").value;
  const c = $("confirmPassword").value;
  if (p.length < 8) return setMsg("pwMsg", "Password must be at least 8 characters.", true);
  if (p !== c) return setMsg("pwMsg", "Passwords do not match.", true);
  password = p;
  mode = "encrypted";
  await persist();
  setMsg("pwMsg", "Encryption enabled.", false);
  render();
}

async function changePassword() {
  const cur = $("curPassword").value;
  const p = $("newPassword2").value;
  const c = $("confirmPassword2").value;
  const { vault } = await chrome.storage.local.get("vault");
  try {
    await CardCrypto.decrypt(vault, cur);
  } catch (e) {
    return setMsg("pwMsg", "Current password is incorrect.", true);
  }
  if (p.length < 8) return setMsg("pwMsg", "Password must be at least 8 characters.", true);
  if (p !== c) return setMsg("pwMsg", "Passwords do not match.", true);
  password = p;
  await persist();
  setMsg("pwMsg", "Password changed.", false);
  render();
}

async function removePassword() {
  const cur = $("curPasswordRemove").value;
  const { vault } = await chrome.storage.local.get("vault");
  try {
    await CardCrypto.decrypt(vault, cur);
  } catch (e) {
    return setMsg("rmMsg", "Current password is incorrect.", true);
  }
  mode = "plain";
  password = null;
  await persist();
  setMsg("rmMsg", "Password removed. Cards stored unencrypted.", false);
  render();
}

init();
