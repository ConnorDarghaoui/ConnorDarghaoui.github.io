# Contact Worker

Cloudflare Worker used by the contact form in `_includes/contact-form.html`.

## Required secrets

```sh
./node_modules/.bin/wrangler secret put TELEGRAM_BOT_TOKEN --config wrangler.contact-form.toml
./node_modules/.bin/wrangler secret put TELEGRAM_CHAT_ID --config wrangler.contact-form.toml
```

## Deploy

```sh
./node_modules/.bin/wrangler deploy --config wrangler.contact-form.toml
```

## Notes

- `ALLOWED_ORIGINS` must include the real public site origin.
- The Worker accepts both `application/json` and the current `text/plain` JSON body used by `assets/js/contact-form.js`.
- The Worker returns `success: true` only after Telegram confirms delivery.
