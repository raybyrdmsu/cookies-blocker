# Start here (≈2 minutes)

The extension already blocks/rejects common cookie banners **with no server and no AI key**. Everything else is optional.

## Required (only you can do this)

1. Download / unzip the built extension, **or** build it:
   ```bash
   npm install && npm run build:extension
   ```
   Output folder: `extension/dist`
2. Chrome → `chrome://extensions` → enable **Developer mode**
3. **Load unpacked** → select the `extension/dist` folder
4. Browse normally. Rejectable banners should disappear / opt out automatically.

That’s it for the core product.

## Optional upgrades

| Goal | What to do |
|------|------------|
| Test page | Popup → **Open test banner page** |
| Rules sync + AI fallback | See **Enable AI** below |
| Hosted API on your Cloudflare | On your machine: `npx wrangler login` then `cd worker && npm run deploy`, then paste the `*.workers.dev` URL into the popup |

## How slip-throughs get caught (better than “AI only”)

1. **Curated CMP rules** (fast)
2. **Remembered per-site plan** from a previous win
3. **Dynamic structural detector** (fixed/sticky high-z overlay + accept/reject buttons + privacy wording, multi-language) — local, no network
4. **AI** only if still failing and AI fallback is on (or you hit **Block on this page**)
5. **Rule promotion** — wins become real rules in your local pack (`dynamicRules`), pushed to the Worker via `POST /rules/propose`, and come back on `GET /rules` sync so the definitions stay updated

## Enable AI (layer 4)

1. In the repo:
   ```bash
   cp worker/.dev.vars.example worker/.dev.vars
   # optional: set OPENAI_API_KEY=sk-... in worker/.dev.vars for real LLM
   npm run dev:worker
   ```
2. Reload the extension in `chrome://extensions`
3. Popup → **AI fallback** ON, **Remember per-site fixes** ON  
4. Worker URL = `http://127.0.0.1:8787`
5. On a missed site → **Block on this page** (forces AI + saves a host plan)

## What I already did for you

- Built the hybrid Chrome extension + Worker API
- Bundled CMP rules (OneTrust, Cookiebot, Quantcast, Didomi, TrustArc, Complianz, generic)
- Packaged a zip at `/opt/cursor/artifacts/cookie-consent-blocker-extension.zip`
- Opened [PR #1](https://github.com/raybyrdmsu/cookies-blocker/pull/1)
