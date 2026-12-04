# asifazad.com: full site

Packaged 3 December 2026. Nothing here is deployed yet.

## What's inside

| Path | What it is |
|---|---|
| `index.html` | Homepage: hero, Sage answer box above the dock, magnifying dock, services, about, features, footer. Fonts and images are inside the file. Metricool tag included. |
| `privacy.html` | Privacy at `/privacy`. Its text comes from Notion > asifazad.com CMS > Frontend > asifazad.com > Privacy (the row's page body); the text in the file is the fallback if Notion is unreachable. Linked from the homepage footer and the Space signup. |
| `space.html` | Space at `/space`: the 3D page ("Sage's Digital Garden") behind the Digital Sage signup. Its content loads from Notion after sign-in, so none of it sits in the page source. |
| `experience.html`, `sage.html`, `links.html` | `/experience`, `/sage` and `/links`: "Work in progress · Live in 2027" pages with one useful link each. Hidden from search (`noindex`) until they're real. |
| `assets/space/` | Room renders, floor plan and Sir icon used by Space. |
| `assets/og/asifazad-og.jpg` | The link-preview card (1200×630) for the homepage and the three new pages. |
| `api/` | Server functions: `subscribe`, `verify`, `space`, `sync` for Space, `page` for plain pages such as Privacy, and `latest` for the homepage's live YouTube, Substack, podcast and Features lists. |
| `lib/core.js` | Shared code for the functions. |
| `package.json` | One dependency: `@vercel/blob` 2.9.0. |
| `vercel.json` | Clean URLs, plus the daily file sync at 02:30 Dhaka time. |
| `.env.example` | The names of the settings Vercel needs. No values. |
| `.gitignore` | Keeps secrets and build folders out of GitHub. |

## Removed because you discontinued them

- The old Space pop-up on the homepage with six tabs (My Projects, Cool Shit, Knowledge Base, Minding My Business, Ongoing, Hobbies), including its styles and script. The header and footer Space links, and Sage's "Step into Space", now open `/space`.
- YouTube links to @experiencewithazad. YouTube points to @theasifazad only. Podcast episode links stay.
- The first, section-by-section version of Space. Only the 3D version is included.
- The old Limitless wording ("a founder-led ecosystem … plus our own products"). The About timeline and Space now say you founded it, backed it as an investor, handed it to your business partner and now advise, and that the 60 channels and 17-person team are still running.
- Netlify files and the old "key in the welcome email" soft gate. Space now opens only after the reader confirms their email.

## Deploy (about 40 minutes the first time)

1. **Branch.** In your repo (github.com/theasifazadexp/theasifazadexp), create a branch such as `space-launch`. Copy everything from this folder into the repo, replacing `index.html` and `vercel.json`.
2. **Notion.** Create an internal integration at notion.so/profile/integrations. Copy its secret into Vercel as `NOTION_TOKEN`. In Notion, open **asifazad.com CMS** > ••• > Connections and add the integration.
3. **Resend** (sends the sign-in email). Add asifazad.com as a domain, add the DNS records it shows you, then create an API key for `RESEND_API_KEY`. Set `MAIL_FROM`, for example `Digital Sage <sage@asifazad.com>`.
4. **Vercel Blob.** Project > Storage > create a Blob store and connect it to the project.
5. **Settings.** Add every name in `.env.example` under Project > Settings > Environment Variables. For `SPACE_SECRET` and `CRON_SECRET`, use long random strings (`openssl rand -base64 32`). Never put a value in a file or the page.
6. **Preview.** Push the branch. Vercel gives you a preview link. Check that the homepage loads, Sage answers, the dock magnifies, the Watch / Read / Listen tabs say "Live" (not "Saved picks"), `/privacy` shows the Notion text, `/experience`, `/sage` and `/links` open, and `/space` shows the signup. Sign up with your own email, open the link, and check that Space opens and your row in Notion > Audience says Confirmed.
7. **Go live.** Merge the branch into `main`.
8. **Refresh the link previews.** Facebook and LinkedIn keep old previews for weeks. Paste `https://asifazad.com` into Facebook's Sharing Debugger (developers.facebook.com/tools/debug) and press Scrape Again, then do the same in LinkedIn's Post Inspector. WhatsApp updates on its own, usually within a day.

## Editing

- **Space:** Notion > asifazad.com CMS > Space Entries. Any text that starts with `DRAFT:` stays hidden on the live site until you rewrite it and delete `DRAFT:`. Changes show within two minutes.
- **Sage's files:** Notion > Sage Library. Private unless you tick Public.
- **Privacy (and later Terms):** Notion > Frontend > asifazad.com > Privacy. Edit the row's page body; the site shows the change within 10 minutes and updates the “Last updated” date itself. Untick Public to take the page offline. A new plain page needs a row with a Slug, Public ticked, and an HTML file like `privacy.html` that asks for that slug.
- **Homepage, About, case studies, services, features:** edit `index.html` directly for now. Their Notion databases (below) are filled in but the site doesn't read them yet.

## How the Notion CMS is laid out

Notion > asifazad.com CMS > Frontend > **asifazad.com** has one row per page: URL, Slug, Status, Public, SEO title, Meta description. Each row holds its own content database:

| Row | Database inside it | Read by the site today? |
|---|---|---|
| Home | Home Sections (hero, stats, Sage box, intro, testimonials, contact, footer) | No, `index.html` |
| Space | Links to Backend > Space Entries, Audience and Sage Library | Yes, `/api/space` |
| About | My Story (opening, 12 timeline entries, ecosystem, 13 chapters, closing) | No, `index.html` |
| Experience | Episodes | No, placeholder page until 2027 |
| Sage | Sage Posts | No, placeholder page until 2027 |
| Case Studies | Case Studies (6) | No, `index.html` |
| Services | Services (4, no prices) | No, `index.html` |
| Links | Links (12) | No, placeholder page until 2027 |
| Features | Features (9) | No, `index.html` |
| Privacy | The row's page body | Yes, `/api/page` |

The old **Site Pages** database is no longer used. Delete it once `/privacy` works on the preview.
- **Weekly (2 minutes):** in Notion > Audience, filter Confirmed rows where Substack is Failed or Not sent, export as CSV, import into Substack, then set those rows to Imported. The automatic Substack add is unofficial and often refused, so this import is the path to rely on.

## Before you go live

- **Privacy page.** Done: `privacy.html`, synced with Notion. It's a plain-language draft, not legal advice. Have it checked against the data protection rules that apply to you and your readers, and confirm two promises in it: replies within 30 days, and the under-13 line.
- **Continue with Sage** links to sage.asifazad.com, which doesn't exist yet, so the button leads nowhere. Either build it first, or point the button to a "Sage is coming" signup.
- **Latest-content feed.** Done: `api/latest.js` reads your YouTube channel (`UCKo7B_oGws8vtP2TWs4DXLw`), the Features playlist, Digital Sage on Substack and the podcast feed (`https://anchor.fm/s/a43e694/podcast/rss`). New items show within about 15 minutes. If a feed is down, the page quietly shows the picks saved inside it.
- **Naming.** The homepage still calls the featured service "Strategic Partner". Brand Architecture v2 calls the hero package "Co-Pilot". Pick one.
- **Space content to finish:** your own "why I built it" lines, demo videos for Sir, BE and Typo, the Spotify playlist link (`CONFIG.SPOTIFY_PLAYLIST_EMBED`), the ONER Club invite link, Bhai Brothers role and still, Creators' Crib and iGear stories, approved interior photos.

## Security

- Secrets live only in Vercel's environment variables. Never commit `.env`.
- Nothing in this folder contains a key, token or password.
