const FIELDS = { cardNumber: "#cardNum", name: "#nameCard", expiry: "#expDate" };

// Set a value and fire input/change events, for fields that accept a single
// programmatic update (name, expiry).
function setNativeValue(el, value) {
  const proto =
    el instanceof HTMLTextAreaElement
      ? HTMLTextAreaElement.prototype
      : HTMLInputElement.prototype;
  const setter = Object.getOwnPropertyDescriptor(proto, "value").set;
  if (setter) setter.call(el, value);
  el.dispatchEvent(
    new InputEvent("input", {
      data: value,
      inputType: "insertText",
      bubbles: true,
      cancelable: true,
    })
  );
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

// The card number field has an anti-autofill guard: it only runs its card BIN
// lookup (which the page uses to "prove" the number was entered by hand) when
// React's onChange fires. A single programmatic value set does not trigger it,
// but a character-by-character sequence of input events does.
function typeCardNumber(el, value) {
  el.focus();
  const setter = Object.getOwnPropertyDescriptor(
    HTMLInputElement.prototype,
    "value"
  ).set;
  for (let i = 0; i < value.length; i++) {
    setter.call(el, value.slice(0, i + 1));
    el.dispatchEvent(
      new InputEvent("input", {
        data: value[i],
        inputType: "insertText",
        bubbles: true,
        cancelable: true,
      })
    );
  }
  el.dispatchEvent(new Event("change", { bubbles: true }));
}

function waitForElement(selector, timeout = 5000) {
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(selector);
    if (existing) return resolve(existing);

    const started = Date.now();
    const timer = setInterval(() => {
      const el = document.querySelector(selector);
      if (el) {
        clearInterval(timer);
        resolve(el);
      } else if (Date.now() - started > timeout) {
        clearInterval(timer);
        reject(new Error("Timed out waiting for " + selector));
      }
    }, 100);
  });
}

function showToast(message, isError = false) {
  document.querySelectorAll(".gyftr-fill-toast").forEach((n) => n.remove());

  const toast = document.createElement("div");
  toast.className = "gyftr-fill-toast";
  toast.textContent = message;
  toast.style.cssText = [
    "position: fixed",
    "left: 50%",
    "bottom: 24px",
    "transform: translateX(-50%)",
    "background: " + (isError ? "#dc3545" : "#198754"),
    "color: #fff",
    "padding: 10px 16px",
    "border-radius: 8px",
    "font: 14px/1.4 system-ui, -apple-system, sans-serif",
    "box-shadow: 0 4px 16px rgba(0,0,0,.2)",
    "z-index: 2147483647",
    "max-width: 90vw",
    "white-space: nowrap",
  ].join(";");
  document.body.appendChild(toast);
  setTimeout(() => toast.remove(), 5000);
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (!msg) return;
  if (msg.type === "NOTIFY") {
    showToast(msg.message, true);
    return;
  }
  if (msg.type === "FILL_CARD" && msg.card) {
    fillCard(msg.card).then(sendResponse);
    return true; // keep the message channel open for the async response
  }
});

async function fillCard(card) {
  if (!card.cardNumber || !card.name || !card.expiry) {
    showToast("Card details are incomplete.", true);
    return { ok: false };
  }

  try {
    const cardEl = await waitForElement(FIELDS.cardNumber);
    const nameEl = await waitForElement(FIELDS.name);
    const expEl = await waitForElement(FIELDS.expiry);

    typeCardNumber(cardEl, card.cardNumber);
    setNativeValue(nameEl, card.name);
    setNativeValue(expEl, card.expiry);

    showToast("Card number, name and expiry filled. Enter your CVV to continue.");
    return { ok: true };
  } catch (e) {
    showToast("Could not find the card form on this page.", true);
    return { ok: false };
  }
}
