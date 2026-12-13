import { ext } from "./browser";
import type { Card, FillCardMessage, NotifyMessage } from "./cards";

const FIELDS = { cardNumber: "#cardNum", name: "#nameCard", expiry: "#expDate" };

const valueSetter = Object.getOwnPropertyDescriptor(
  HTMLInputElement.prototype,
  "value"
)?.set;

function setNativeValue(
  el: HTMLInputElement | HTMLTextAreaElement,
  value: string
): void {
  if (!valueSetter) return;
  valueSetter.call(el, value);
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

function typeCardNumber(el: HTMLInputElement, value: string): void {
  if (!valueSetter) return;
  el.focus();
  for (let i = 0; i < value.length; i++) {
    valueSetter.call(el, value.slice(0, i + 1));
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

function waitForElement(selector: string, timeout = 5000): Promise<Element> {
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

function showToast(message: string, isError = false): void {
  document.querySelectorAll(".card-autofill-toast").forEach((n) => n.remove());

  const toast = document.createElement("div");
  toast.className = "card-autofill-toast";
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

async function fillCard(card: Card): Promise<{ ok: boolean }> {
  if (!card.cardNumber || !card.name || !card.expiry) {
    showToast("Card details are incomplete.", true);
    return { ok: false };
  }
  try {
    const cardEl = await waitForElement(FIELDS.cardNumber);
    const nameEl = await waitForElement(FIELDS.name);
    const expEl = await waitForElement(FIELDS.expiry);

    typeCardNumber(cardEl as HTMLInputElement, card.cardNumber);
    setNativeValue(nameEl as HTMLInputElement, card.name);
    setNativeValue(expEl as HTMLInputElement, card.expiry);

    showToast("Card number, name and expiry filled. Enter your CVV to continue.");
    return { ok: true };
  } catch {
    showToast("Could not find the card form on this page.", true);
    return { ok: false };
  }
}

function isNotify(msg: unknown): msg is NotifyMessage {
  return (
    typeof msg === "object" && msg !== null && (msg as NotifyMessage).type === "NOTIFY"
  );
}

function isFillCard(msg: unknown): msg is FillCardMessage {
  return (
    typeof msg === "object" &&
    msg !== null &&
    (msg as FillCardMessage).type === "FILL_CARD" &&
    Boolean((msg as FillCardMessage).card)
  );
}

ext.runtime.onMessage.addListener((raw, _sender, sendResponse) => {
  if (isNotify(raw)) {
    showToast(raw.message, true);
    return;
  }
  if (isFillCard(raw)) {
    fillCard(raw.card).then(sendResponse);
    return true;
  }
});
