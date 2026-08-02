# Company Research Assistant

An AI-powered application that researches any company from just a **name** or a **website URL**. It discovers the official website (when only a name is given), crawls the site for meaningful pages, enriches the data with live web search, runs everything through an LLM on OpenRouter, identifies real competitors, and generates a professional downloadable PDF report — all through a ChatGPT-style chat interface.

Built as part of the Relu Consultancy AI & Automation Developer hiring assignment.

---

## Live Demo

- **Deployed URL:** _[add your Vercel/Netlify link here]_
- **GitHub Repo:** _[add your public repo link here]_

---

## Features

### Core Functionality
- Accepts either a **company name** (`Tesla`) or a **website URL** (`https://tesla.com`) as input
- Automatic official-website discovery via Serper.dev when given just a name, filtering out noisy sources (Wikipedia, LinkedIn, Crunchbase, social media, etc.)
- Custom website crawler (Cheerio-based) that:
  - Targets About / Product / Service / Solution / Contact / Pricing pages
  - Skips login, signup, cart, account, and legal pages
  - Deduplicates visited URLs
  - Falls back to `sitemap.xml` for additional relevant links
  - Caps crawl depth at 7 pages for speed
- Serper.dev search integration for contact info and competitor discovery, layered on top of crawled site content
- AI analysis via OpenRouter with support for **any OpenRouter model ID**, plus an automatic retry with a stricter JSON-only prompt if the first response isn't parseable
- AI-generated **company summary**, **products/services**, **pain points**, and **competitor list** (name + website)
- Professional, single-click downloadable **PDF report** (via `pdfkit`) containing all company and competitor information
- ChatGPT-style chat interface with:
  - Progress/loading indicators
  - Data-completeness badge (e.g. "4/4 data points found")
  - Source page references (collapsible "Sources analyzed" list)
  - Error bubbles with a **Retry** button on failure
- Fully responsive layout (desktop and mobile)

### Bonus Features Implemented
- **AI model selection** — choose any OpenRouter-supported model, not locked to one
- **Discord Bot Integration** — dedicated sidebar tab for Bot Token, Channel ID, Applicant Name, and Applicant Email. After every successful research run, the app automatically posts the applicant details, company name/website, and the generated PDF as an attachment to the configured Discord channel
- **In-browser API key entry** — OpenRouter and Serper keys can be entered directly in the sidebar's **API** tab (stored in `localStorage`) as an alternative to environment variables, so an evaluator can test the app without needing access to `.env` files or a hosting dashboard

---

## Tech Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 14 (App Router) |
| UI | React 18, plain CSS (no framework dependency) |
| AI | OpenRouter (`/chat/completions`, model-agnostic) |
| Search | Serper.dev |
| Crawling | Cheerio |
| PDF generation | pdfkit |
| Bot integration | Discord REST API (`/channels/{id}/messages`) |

---

## Getting Started

### 1. Install dependencies
```bash
npm install
```

### 2. Configure environment variables
```bash
cp .env.example .env.local
```
Fill in `OPENROUTER_API_KEY` and `SERPER_API_KEY` in `.env.local`.

> You can skip this step entirely and instead paste your OpenRouter and Serper keys directly into the sidebar's **API** tab in the running app. Keys entered there are stored only in `localStorage`, sent with each request, and take priority over environment variables if both are set — this is intentional, so an evaluator can plug in their own keys without touching your `.env` file or Vercel dashboard.

### 3. Run the app
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

---

## Environment Variables

| Variable | Required | Description |
|---|---|---|
| `OPENROUTER_API_KEY` | Yes, unless entered in the sidebar | Used for all AI analysis calls to OpenRouter. Get a key at [openrouter.ai/keys](https://openrouter.ai/keys) |
| `SERPER_API_KEY` | Yes, unless entered in the sidebar | Used for official-website discovery, contact-info search, and competitor search. Get a key at [serper.dev](https://serper.dev) |

No database, authentication, or persistent server-side storage is used — every research run is generated fresh, per request.

---

## Discord Integration

In the sidebar's **Discord** tab, enter:
- Bot Token
- Channel ID
- Applicant Full Name
- Applicant Email

After each successful research run, the app automatically sends a message to the configured Discord channel with the applicant's name and email, the researched company's name and website, and the generated PDF report attached.

**How the bot was set up (for reference/reproduction):**
1. Create an application at the [Discord Developer Portal](https://discord.com/developers/applications)
2. In the **Bot** tab, click **Reset Token** to generate and copy the bot token, and enable **Message Content Intent**
3. In **OAuth2 → URL Generator**, select the `bot` scope with **Send Messages** and **Attach Files** permissions
4. Open the generated URL and authorize the bot into a server
5. Enable Developer Mode in Discord (**User Settings → Advanced/Developer**), then right-click the target channel and select **Copy Channel ID**
6. Paste the Bot Token and Channel ID into the app's Discord tab and click **Save Discord Config**

Implementation lives in `app/api/discord/route.js` — it builds a multipart form with a JSON payload and the PDF as a file attachment, then POSTs directly to the Discord REST API (`/api/v10/channels/{channelId}/messages`) using `Authorization: Bot <token>`.

---

## Project Structure

```
app/
  page.js                  Main chat UI, sidebar (API/Discord tabs), result card
  layout.js                Root layout
  globals.css               Styling
  api/
    research/route.js      Orchestrates search + crawl + AI analysis
    pdf/route.js            Generates the PDF report
    discord/route.js        Sends report + applicant info to Discord
lib/
  crawler.js                Website crawler (Cheerio-based)
  serper.js                  Serper.dev search wrappers
  openrouter.js              OpenRouter AI call, prompt, JSON parsing + retry
  pdf.js                      PDF generation (pdfkit)
```

---

## How It Works

1. User submits a company name or website URL in the chat input
2. If a name was given, `lib/serper.js` searches for the **official website**, filtering out aggregator/social sites
3. `lib/crawler.js` crawls the site starting from the homepage, discovers relevant internal links (About/Product/Service/Contact/Pricing), merges in `sitemap.xml` links, dedupes, and extracts clean text from up to 7 pages
4. `lib/serper.js` runs parallel searches for contact details and competitors
5. All collected text is passed to `lib/openrouter.js`, which prompts the selected AI model to return structured JSON: company summary, products/services, pain points, phone/address, and competitors — with an automatic stricter-prompt retry if the first response fails to parse
6. Results are rendered in the chat as a result card with a data-completeness indicator and collapsible source list
7. Clicking **Download PDF Report** calls `app/api/pdf/route.js`, which generates a formatted PDF via `pdfkit`
8. If Discord is configured, the same report is automatically POSTed to the configured Discord channel with applicant details attached

---

## Deployment

Deploy as a standard Next.js app on Vercel, Netlify, or Cloudflare:
```bash
vercel deploy
```
Set `OPENROUTER_API_KEY` and `SERPER_API_KEY` as environment variables in your hosting platform's dashboard (optional if you plan to always enter keys via the sidebar).

---

## Notes

- API keys entered via the sidebar are stored client-side only (`localStorage`) and are never persisted on a server.
- The app is fully stateless — no database, accounts, or report history, per assignment requirements.
- RAG was intentionally not implemented, as explicitly stated as not required in the assignment brief.