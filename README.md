# NERVLAB Inventory Intake App

Phone-first app for adding stock to the NERVLAB Notion ordering database. Photograph a product label (as many photos as needed), check the details, save one row per unit. Photos are attached to the Notion page.

- **Frontend:** plain HTML/JS in `public/`. Add it to the iPhone home screen from Safari.
- **Backend:** Netlify Functions in `netlify/functions/`. These hold the Notion and Anthropic keys.
- **Barcodes:** decoded on the phone with zxing-wasm (`public/vendor/`). GS1 DataMatrix gives lot, expiry and GTIN.
- **Labels:** read by Claude through `/api/read-label`.

## 1. Notion integration (about 5 minutes)

1. Go to https://www.notion.so/profile/integrations, choose **New integration** and select the NERVLAB workspace. Type: **Internal**. Name: `NERVLAB Inventory Intake`.
2. Under **Capabilities**, tick *Read content*, *Insert content* and *Update content*. Leave the user information options off.
3. Copy the **Internal Integration Secret**. This is `NOTION_TOKEN`.
4. Open the **Ordering** database as a full page, then **••• → Connections → NERVLAB Inventory Intake**.
5. Do the same for the **Locations** database (the one the `Location` property links to). The app uses it to list locations.
6. Copy the Ordering database ID. It's the 32-character string in the URL, before `?v=`. This is `NOTION_DATABASE_ID`.

The integration can only see these two databases.

## 2. Anthropic API key

Create a key at https://console.anthropic.com and set a monthly spend limit. Each item read sends 1 to 5 photos and costs a few cents.

## 3. Deploy on Netlify

1. Push this folder to a new GitHub repo, e.g. `dezeraecox/lab-intake`.
2. In Netlify, choose **Add new site → Import from Git** and pick the repo. No build command is needed. Publish directory is `public` (already set in `netlify.toml`).
3. Under **Site configuration → Environment variables**, add:

| Variable | Value |
|---|---|
| `NOTION_TOKEN` | integration secret from step 1 |
| `NOTION_DATABASE_ID` | Ordering database ID |
| `ANTHROPIC_API_KEY` | from step 2 |
| `APP_PASSCODE` | a passcode to share with the lab |
| `DEFAULT_TAG` | optional. Batch tag pre-filled at the start of Notes (default `MRW Reagent`; set it to empty for none) |
| `ANTHROPIC_MODEL` | optional (default `claude-sonnet-5-5`) |

4. Redeploy so the variables take effect.

## Using it

1. Sign in with your name and the lab passcode. This is remembered on the phone.
2. Pick the **location** for the batch and check the **batch tag**.
3. **Photograph label**. Add more photos if the name and catalogue number are on different sides. Each photo re-reads all of them together.
4. Check the highlighted fields. If the catalogue number is already in the ordering database, the app shows the match and fills in the name, vendor and URL from it.
5. Set **Units** for identical items and tap **Save**. Each unit becomes its own row with Status *Received*, today's *Date requested*, the location, the photos in the page body and Notes like `MRW Reagent · Lot: … · Exp: … · GTIN: …`.

Rows show the integration as *Created by*. The person who entered the item is written in the page body.

## Changing what gets written

Property names and defaults are at the top of `netlify/lib/intake.mjs` (`FIELDS`, `DEFAULTS`). Dropdown options (Category, ChemAlert?, Vendor) are read live from the database, so new options appear on their own.
