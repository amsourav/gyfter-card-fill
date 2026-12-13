import type { Card } from "./cards";

export function cardDetails(card: Card, isDefault = false): HTMLElement {
  const details = document.createElement("div");
  const title = document.createElement("strong");
  title.className = "label";
  const ending = card.cardNumber.slice(-4);
  title.textContent = card.label || `Card ending ${ending}`;
  details.append(title);
  if (isDefault) {
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = "Default";
    details.append(" ", badge);
  }
  const meta = document.createElement("div");
  meta.className = "meta";
  meta.textContent = `•••• ${ending} • ${card.name} • ${card.expiry}`;
  details.append(meta);
  return details;
}
