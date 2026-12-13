export type Card = {
  id: string;
  label?: string;
  cardNumber: string;
  name: string;
  expiry: string;
};

export type Mode = "plain" | "encrypted";

export type Vault = {
  salt: string;
  iv: string;
  ciphertext: string;
};

export type FillCardMessage = { type: "FILL_CARD"; card: Card };
export type NotifyMessage = { type: "NOTIFY"; message: string };
export type Message = FillCardMessage | NotifyMessage;
