# Proxmint for Directus

A Flow operation, **Fetch page from a country**: it reads a web page as a visitor from the country you name, through
[Proxmint](https://proxmint.com) residential, mobile or datacenter IPs, and hands the page to the next step of your Flow.

![The options of the operation](https://raw.githubusercontent.com/proxmint/directus-extension-proxmint/main/assets/options.png)

## Install

In Directus, open **Settings → Marketplace**, search for `Proxmint` and install it. The extension runs in the Directus
sandbox, and the sandbox lets it send requests to `https://proxmint.com/*` and nowhere else.

On a self-hosted project you can also
[add the npm package](https://directus.com/docs/self-hosting/including-extensions) `directus-extension-proxmint`.

Then create an API key under Settings in the dashboard: https://proxmint.com/dashboard/settings

## Options

| Option | What to enter |
|---|---|
| URL | The page to fetch: an http or https address. |
| Country | Two letters, such as `us`, `de` or `jp`. Empty: the targeting saved in your Proxmint dashboard. |
| Product | `residential` (default), `premium-residential`, `mobile` or `datacenter`. Your account needs data on it. |
| Format | `text` (default): readable text without tags. `html`: the raw markup. |
| API key | Your Proxmint key. The field is masked. Best as `{{$env.PROXMINT_API_KEY}}`, see below. |

All options take values from earlier steps, such as `{{$trigger.body.url}}`.

### Keep the key out of the Flow log

Directus saves the options of every step in the log of the Flow. A key typed into the field is saved there too, as plain
text. An environment variable is hidden in that log, so set these two on your server and enter
`{{$env.PROXMINT_API_KEY}}` as the API key:

```
PROXMINT_API_KEY="pmk_..."
FLOWS_ENV_ALLOW_LIST="PROXMINT_API_KEY"
```

If you can't set environment variables, set **Activity & Logs Tracking** in the Flow to **Do Not Track Anything**.

## What the next step gets

```json
{ "ok": true, "status": 200, "url": "https://example.com/pricing", "title": "Pricing", "truncated": false, "content": "..." }
```

`url` is the final address after redirects. `content` holds up to 50,000 characters, and `truncated` says if the page was
longer. For a file that is not text, such as an image, `content` is `null` and `note` says why.

When a fetch fails, the Flow takes the reject path. `{{$last.message}}` says what went wrong. If Proxmint could not load
the page, `{{$last.reason}}` and `{{$last.advice}}` are there too. Check `status` on the success path as well: a site can
answer with an error page.

## Example: compare a price page from two countries

1. Create a Flow with a **Schedule** or **Manual** trigger.
2. Add **Fetch page from a country** with the key `germany`, the URL of the price page and the country `de`.
3. On its success path, add a second one with the key `usa`, the same URL and the country `us`.
4. Add **Run Script** to pick the first price out of each page:

   ```js
   module.exports = async function ({ germany, usa }) {
   	const price = (page) => page.content?.match(/[$€£]\s?\d[\d.,]*|\d[\d.,]*\s?[$€£]/)?.[0] ?? null;
   	return { germany: price(germany), usa: price(usa) };
   };
   ```

5. Add **Create Data** or **Send Email** to store or send `{{$last.germany}}` and `{{$last.usa}}`.
6. Connect the reject path of both fetches to a **Send Notification** with `{{$last.message}}`.

## Good to know

- JavaScript on the page is not run.
- Each fetch uses the data of your product. [Prices](https://proxmint.com/pricing) are per GB, with no subscription.
- The page is loaded by the hosted [Proxmint MCP server](https://proxmint.com/docs/mcp), so your proxy password never
  reaches Directus. API keys are read-only: they can't buy, pay or change settings.
- Use it for pages you may access. The [acceptable use policy](https://proxmint.com/aup) applies.

## License

MIT
