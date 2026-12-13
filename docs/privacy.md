# Card Autofill privacy policy

Card Autofill saves the card label, card number, name, expiry and default card
selection in your browser profile. It does not store or fill CVV codes.

When you choose a card or use the default card shortcut, the extension enters
the number, name and expiry into the payment form on `https://pay.gyftr.com/`.
The payment site can read the values you enter there. The extension does not
send card details to the developer, use analytics, sell data or use it for ads.

Without a master password, saved cards are stored unencrypted. With a master
password, the extension encrypts the saved vault locally. It does not save
your password. Chrome uses session storage for unlocked cards. In browsers
without session storage, a decrypted copy is stored locally. It expires after
30 minutes and is removed on the next access. **Lock vault** clears the cache.

To delete a card, open **Manage**, select the menu beside the card and choose
**Delete**. Removing the extension deletes its local extension storage.

For questions, use the [project issue tracker](https://github.com/amsourav/gyfter-card-fill/issues).
Do not post card details or passwords.
