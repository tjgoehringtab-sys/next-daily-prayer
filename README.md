# NEXT Daily Prayer — Bedrock Church

A small, fast website that gives the church one short devotional each day for the NEXT campaign: an NIV passage, a reflection, a guided prayer, and one prompt to carry through the day. There are no accounts, no database, and no server code. It's plain HTML, CSS, and JavaScript, so any static web host can run it.

## What's in the folder

| File | What it is | Edit it? |
|---|---|---|
| `content/config.js` | Start date, website and app links, giving, updates, draft notes | **Yes**: dates and links live here |
| `content/devotionals.js` | The 45-day NEXT devotional (Jan 1 – Feb 14, 2027) | **Yes**: add or revise days here |
| `content/messages.js` | Text shown before the start date and after the last day | Sometimes |
| `index.html` | Page layout, About NEXT text, footer, share preview tags | Rarely |
| `assets/css/site.css` | Colors, fonts, spacing | For branding changes |
| `assets/js/app.js` | Date logic, day navigation, sharing, links | No |
| `assets/brand/` | Bedrock wordmark, hexagon mark, NEXT logo, chevrons (SVG) | Replace to rebrand |
| `assets/img/`, `assets/icons/` | Photos, social preview image, favicons | Replace as needed |
| `tools/check-content.js` | Checks devotionals and NIV limits | Run after edits |
| `tests/test_site.py` | Automated browser tests | Optional |

## Common changes

You can ask Claude to make any of these. Name the file and the change, for example: "In content/config.js, set the start date to October 4, 2026."

**Change the start date.** The first devotional is set for Friday, January 1, 2027 (`campaignStartDate: "2027-01-01"` in `content/config.js`), and the last for Sunday, February 14. The day changes at midnight Eastern Time for everyone. Before the start date, visitors see a "We begin praying together on…" card.

**Add devotionals.** In `content/devotionals.js`, copy the last entry, paste it at the end, and number it 46, 47, and so on. Each day has a theme, a Scripture, Today’s Thought (`reflection`), Put It Into Practice (`practice`), and Pray for Bedrock (`prayer`). Keep days numbered with no gaps. Don't renumber or reorder days after launch. Then run `node tools/check-content.js`. It flags missing fields, numbering gaps, placeholder Scripture, and the NIV limits.

**After the last day.** `afterLastDay: "rest"` (the current setting) shows a thank-you card and the list of all 45 days after February 14. `"repeat"` starts again with the first devotional instead.

**Turn on giving.** In `content/config.js`, set `giving.show: true` and paste the real link into `giving.url`. The button appears below the About section, so prayer stays first.

**Turn on campaign updates.** Set `updates.show: true`. The two items already there are copied from the booklet ($7–8M estimate, first $3M, $500K given, the two goals). Confirm the figures are current before you turn this on.

**Links.** `churchUrl` is set to https://www.mybedrock.church/ and links the logo, the footer, and the Stay connected section. Set `siteUrl` to this site's public address so shared links use it.

**The app.** The `app` settings hold the App Store and Google Play links for the BedrockSRQ app. Each store button shows only when its link is filled in. Set `app.show: false` to hide the app section.

**Before launch.** Set `showDraftNotes: false` to hide the dashed "Draft" notes and the review checklist.

**Social preview.** In `index.html`, search for `SITE-URL` and replace the `og:image` path with the full address of `assets/img/og-image.png`. Also fill in `og:url`. Some apps only show the preview image when it has a full address. To regenerate the image and icons after a logo change, run `python3 tools/make_images.py`.

**Branding.** Colors are tokens at the top of `assets/css/site.css`:

- `--next-charcoal` and `--next-orange` come from the NEXT logo.
- `--flame-a` and `--flame-b` are the Bedrock gradient.
- `--brown` is the booklet panel color.

Fonts: the booklet uses Ivy Presto Display, a paid Adobe font, with Poppins. The site uses Playfair Display as the closest free stand-in. If Bedrock has an Adobe Fonts license, add its embed code in `index.html` and change `--font-display`. Logos are inline SVG in `index.html`, marked with `BRAND:` comments, with copies in `assets/brand/`.

## Links

- `https://your-site/#2026-10-14` opens that day's devotional. This is what the Share button sends. Future dates don't open early.
- `?date=2026-10-14` also works and is converted to the `#` form.
- `#preview-2026-10-20` shows the site as it will look on that date, so you can review before launch. Add `~2026-10-14` to open a specific day while previewing. While draft notes are on, the review panel at the bottom has a date box that does the same thing.

## How it behaves

- **Daily change:** midnight in America/New_York, no matter where the visitor is. If the page stays open overnight, it updates itself. If someone returns to an old tab, it updates when the tab comes back into view.
- **Missed a day:** arrows beside the date step back and forward through past days. The Missed a day? section lists every past prayer and has a date picker. Future days don't open early.
- **No tracking:** there are no accounts, check-ins, counts, or streaks. Nothing is saved on the visitor's device.
- **Share:** opens the phone's share sheet. Where that isn't available, it copies the link. If copying is blocked, it shows the link to copy by hand.
- **Missing content:** if a day is missing or incomplete, a general NEXT prayer appears instead. The page never shows a blank or broken card.
- **Accessibility:** large tap targets, strong contrast in light and dark mode, screen-reader labels, and reduced motion respected. It passes an axe-core scan with no violations.

## Scripture (NIV) permissions

Biblica's NIV policy allows quoting up to 500 verses without written permission. The quoted verses must not make up a complete book of the Bible or 25% or more of the total text of the work. The full copyright notice is in the site footer, and "NIV" follows every quotation.

This site quotes 46 verses, which is about 7% of its text. `tools/check-content.js` recalculates both numbers after edits. Every passage was checked word for word against two licensed NIV sources (bible.com/YouVersion and biblia.com) on Dec 29, 2026. Where a speech opens or closes outside the quoted verses, the unmatched quotation mark is left off. If you ever need wording you can't verify, add `placeholder: true` to that day's `scripture`. The site will label it as a draft, not NIV text.

The booklet's Isaiah 54:2 ("Enlarge the site of your tent… drive your stakes deep") is not NIV wording. It's close to the CSB, which reads "drive your pegs deep." The site uses the NIV wording.

## Putting it online

Upload the whole folder to any static host. Ask whoever manages Bedrock's website, or use one of these:

- **Netlify Drop:** drag the folder onto app.netlify.com/drop, then add a custom domain.
- **Cloudflare Pages** or **GitHub Pages:** connect a repository or upload the folder.
- **An existing church website host:** upload the folder as a subfolder, such as `/next/`.

No API keys or passwords are used anywhere. Everything in `content/` is visible to visitors.

## Testing

```bash
node tools/check-content.js                 # content + NIV limits
python3 -m http.server 8765 &               # serve locally
python3 tests/test_site.py                  # 95 browser checks (needs Playwright)
```
