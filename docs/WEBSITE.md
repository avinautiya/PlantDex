# PlantDex website

The same game as the phone app, as a website anyone can open: a pixel home screen at `/`, the game at `/play`.
Desktop gets a framed game with keyboard shortcuts; phones get it full screen. The native app is unchanged.

## Screen sizes

| Window | Layout |
|---|---|
| 1000 px wide and 480 px tall or more (laptops, desktops, iPad landscape) | Desktop: panels on the left, big map or Adventure stage on the right, keyboard shortcuts |
| 600-999 px (tablets, small windows) | One centred column, up to 560 px wide |
| Phones | Full screen, like the app |
| Phone held sideways | A friendly "turn your phone" message |

## Build and preview

```bash
cd apps/mobile
npm run build:web          # expo export + share tags, SPA fallbacks, robots.txt  -> apps/mobile/dist
npm run serve:web          # preview the production build at http://localhost:4173
```

Set these before building (all optional):

| Variable | What it does |
|---|---|
| `EXPO_PUBLIC_GOATCOUNTER` | Your GoatCounter site code. Turns on anonymous visitor counting. |
| `SITE_URL` | Your public address, e.g. `https://plantdex.com`. Adds canonical URL, sitemap, share link. |

## Deploy (free options)

The site is static files; any host works. It needs "send every path to index.html" (already configured).

- **Vercel**: import the repo, set root directory `apps/mobile`. `vercel.json` has the build command and rewrites.
- **Netlify / Cloudflare Pages**: build command `npm run build:web`, publish `apps/mobile/dist`. `_redirects` is generated.
- **GitHub Pages**: publish `apps/mobile/dist` (a `404.html` copy handles deep links to `/play`).

Then point your domain (e.g. plantdex.com) at the host in the host's domain settings.

## Counting visitors for research (no login, no cookies)

Uses [GoatCounter](https://www.goatcounter.com): free for non-commercial use, open source, no cookies, no personal data,
no cross-site tracking, GDPR-friendly, so no consent banner is needed.

1. Create a free site at goatcounter.com. Your site code is the part before `.goatcounter.com`.
2. In GoatCounter settings tick "Allow adding visitor counts on your website" if you want the public counter on the home page.
3. Build with `EXPO_PUBLIC_GOATCOUNTER=<your-code>` and deploy.
4. Your dashboard shows visits, unique visitors, countries, browsers, referrers, and these milestone events
   (counted by name only, never any user content): `play-start`, `adventure-start`, `first-log`, `notebook-log`,
   `hotspot-guide`, `backup-download`, `backup-restore`.
   Funnel idea: home page views -> `play-start` -> `first-log` shows how many visitors actually take part.

Visitors who send Do Not Track are not counted. The home page footer tells visitors what is counted.

## Why there is no login

Progress is stored in the browser. To move to another device, Profile > SAVE BACKUP downloads one file, and
RESTORE reads it back (validated before use). If you later need accounts or a shared leaderboard, add a backend
(e.g. Supabase anonymous sign-in) behind the same save format in `features/game/fieldSave.ts`.

## Tips for research use

- Visitor counts are per browser, not per person: one person on two devices counts twice.
- Plant data comes from iNaturalist, capped per device per day (`features/field/apiBudget.ts`), so a spike of visitors
  cannot overload their API. Their terms ask for reasonable use; consider contacting them if you expect heavy traffic.
- Any study using player data should go through your school or institution's review process.
