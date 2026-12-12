const $ = (id) => document.getElementById(id);

let isEncrypted = false;

function hide(el) {
  el.classList.add("hidden");
}
function show(el) {
  el.classList.remove("hidden");
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[c]));
}

async function loadState() {
  const { mode } = await chrome.storage.local.get("mode");
  isEncrypted = mode === "encrypted";

  if (isEncrypted) {
    const s = await chrome.storage.session.get("unlockedCards");
    const cards = s.unlockedCards;
    if (!cards) return renderLock();
    return renderList(cards);
  }

  const r = await chrome.storage.local.get("cards");
  renderList(r.cards || []);
}

function renderLock() {
  hide($("list-view"));
  show($("lock-view"));
  $("lock-error").textContent = "";
  $("password").focus();
}

function renderList(cards) {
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
    const label = card.label || "Card ending " + card.cardNumber.slice(-4);
    row.innerHTML =
      "<div><div class=\"label\">" + escapeHtml(label) + "</div>" +
      "<div class=\"meta\">•••• " + card.cardNumber.slice(-4) +
      " • " + escapeHtml(card.name) + " • " + escapeHtml(card.expiry) + "</div></div>";
    row.addEventListener("click", () => fillCard(card));
    list.appendChild(row);
  }
}

async function fillCard(card) {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  if (!tab || tab.id == null) return;

  try {
    await chrome.tabs.sendMessage(tab.id, { type: "FILL_CARD", card });
    window.close();
  } catch (e) {
    $("list-error").textContent =
      "Open the GyFTR payment page (pay.gyftr.com) in this tab first.";
    $("list-error").classList.remove("hidden");
  }
}

$("unlock").addEventListener("click", async () => {
  const pwd = $("password").value;
  const { vault } = await chrome.storage.local.get("vault");
  try {
    const cards = await CardCrypto.decrypt(vault, pwd);
    await chrome.storage.session.set({ unlockedCards: cards });
    $("password").value = "";
    renderList(cards);
  } catch (e) {
    $("lock-error").textContent = "Wrong password.";
  }
});

$("password").addEventListener("keydown", (e) => {
  if (e.key === "Enter") $("unlock").click();
});

$("lock").addEventListener("click", async () => {
  await chrome.storage.session.remove("unlockedCards");
  loadState();
});

$("manage").addEventListener("click", (e) => {
  e.preventDefault();
  chrome.runtime.openOptionsPage();
});

$("add-first").addEventListener("click", () => chrome.runtime.openOptionsPage());

loadState();
