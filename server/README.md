# Walk together: the online service

A tiny Cloudflare Worker (`coop-worker.js`) that keeps each family's progress cards, so the apps can
see each other's walkers. Free plan is plenty: each app writes at most a few times an hour.

A card holds only first name, route, km, steps and badge count. A family is a secret code
(16 random letters and digits); anyone with the code can read and write that family's cards.

## Set up (once)

```
cd server
npx wrangler login                      # opens the browser: sign in to Cloudflare, Allow
npx wrangler kv namespace create COOP   # copy the id it prints into wrangler.toml
npx wrangler deploy                     # prints the address, like https://weight-tracker-coop.<name>.workers.dev
```

Then put that address in `DEFAULT_SERVER` in `../coop.js` and release the app.

## Test locally

```
npx wrangler dev --port 8787 --local
WT_COOP_SERVER=http://127.0.0.1:8787 WT_USER_DATA="C:/temp/wt-test" npx electron .
```
