import type { Card } from "./cards";

export function orderedCards(cards: Card[], defaultId: string | null): Card[] {
  const primary = cards.find(card => card.id === defaultId);
  return primary ? [primary, ...cards.filter(card => card !== primary)] : cards;
}

export function cardDetails(card: Card, index: number): HTMLElement {
  const details = document.createElement("span");
  const title = document.createElement("strong");
  const ending = card.cardNumber.slice(-4);
  title.textContent = card.label || `Card ending ${ending}`;
  const meta = document.createElement("span");
  meta.className = "meta";
  if (index === 0) {
    details.className = "featured";
    const badge = document.createElement("span");
    badge.className = "badge";
    badge.textContent = "Default";
    const number = document.createElement("span");
    number.className = "number";
    number.textContent = `•••• •••• •••• ${ending}`;
    meta.textContent = card.name;
    const expiry = document.createElement("span");
    expiry.textContent = card.expiry;
    meta.append(expiry);
    details.append(title, badge, number, meta);
  } else {
    details.className = "compact";
    const icon = document.createElement("span");
    icon.className = index % 2 ? "mini" : "mini copper";
    meta.textContent = `•••• ${ending}  ·  ${card.expiry}`;
    details.append(icon, title, meta);
  }
  return details;
}
