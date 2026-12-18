# Facebook10 pairing relay

Deploy this directory as a separate Vercel project and configure Vercel KV. The relay stores only a random six-digit code, a nonce, and a `paired` flag for five minutes. It never receives Facebook passwords, cookies, access tokens, or session headers. `/pair?code=...` is the mobile confirmation page. The confirmation page still needs to be connected to the official Meta OAuth/device authorization flow before a native Facebook session can be created.

Set `pairingRelay` in `apps/Facebook10Preview/assets/main.qml` to the deployed HTTPS origin. Do not use a public demo relay or put credentials in the QR code.
