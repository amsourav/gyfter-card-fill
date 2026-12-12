// Shared WebCrypto helpers for encrypting/decrypting the card vault.
// Loaded only in extension pages (options.html and popup.html), which are
// secure contexts where crypto.subtle and base64 are available.
(function () {
  const te = new TextEncoder();
  const td = new TextDecoder();

  function bytesToB64(bytes) {
    const arr = new Uint8Array(bytes);
    let bin = "";
    for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    return btoa(bin);
  }

  function b64ToBytes(b64) {
    const bin = atob(b64);
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  async function deriveKey(password, saltBytes) {
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      te.encode(password),
      "PBKDF2",
      false,
      ["deriveKey"]
    );
    return crypto.subtle.deriveKey(
      { name: "PBKDF2", salt: saltBytes, iterations: 310000, hash: "SHA-256" },
      keyMaterial,
      { name: "AES-GCM", length: 256 },
      false,
      ["encrypt", "decrypt"]
    );
  }

  window.CardCrypto = {
    async encrypt(cards, password) {
      const salt = crypto.getRandomValues(new Uint8Array(16));
      const iv = crypto.getRandomValues(new Uint8Array(12));
      const key = await deriveKey(password, salt);
      const ciphertext = await crypto.subtle.encrypt(
        { name: "AES-GCM", iv },
        key,
        te.encode(JSON.stringify(cards))
      );
      return {
        salt: bytesToB64(salt),
        iv: bytesToB64(iv),
        ciphertext: bytesToB64(new Uint8Array(ciphertext)),
      };
    },

    async decrypt(vault, password) {
      const key = await deriveKey(password, b64ToBytes(vault.salt));
      const plaintext = await crypto.subtle.decrypt(
        { name: "AES-GCM", iv: b64ToBytes(vault.iv) },
        key,
        b64ToBytes(vault.ciphertext)
      );
      return JSON.parse(td.decode(plaintext));
    },
  };
})();
