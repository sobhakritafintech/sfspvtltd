# Festival Updates — Sobhakrita Fintech Solutions

This guide explains how the festival/special-day banner system works, which files control it, and how to add or update an occasion without running a setup script.

## 1. How it works

- The browser reads `public/config/special-days.config.json` to identify occasions and their messages.
- The website uses India Standard Time (`Asia/Kolkata`) to select the active date.
- The banner endpoint `/api/banners` scans the relevant image folders at request time. You do **not** need to run `node scripts/setup-banners.js` or regenerate a manifest.
- The banner engine loads all images in the selected occasion's folder and automatically rotates through them when there are two or more images.
- If multiple configured occasions have the same date, their images are combined into the same carousel for that day.
- The static `public/banners/manifest.json` is a fallback; on the normal GoDaddy Node.js app, adding an image to an existing configured folder does not require editing the manifest.

## 2. Important files

| File/folder | Purpose | When to edit |
|---|---|---|
| `public/config/special-days.config.json` | Main registry of dates, slugs, Telugu/English titles and messages, and carousel settings | Add an occasion or change its date/message/settings |
| `public/banners/<slug>/` | Image folder for each occasion | Add, replace, or remove images for that occasion |
| `public/banners/updates/` | General banner images shown when no occasion image is available, and optionally alongside festival images if `updatesMode` is `merge` | Add general promotional/update images |
| `/api/banners` | Dynamically discovers images on GoDaddy/Node.js hosting | Usually no changes needed |
| `public/js/special-days-engine.js` | Chooses the date, builds the carousel, auto-scroll, dots and swipe behavior | Only for banner behavior/code changes |
| `public/banner.html` | Carousel markup | Only for structural/layout changes |
| `public/css/special-days.css` | Banner appearance and responsive sizing | Only for visual changes |
| `public/banners/manifest.json` | Fallback image list | Normally no change needed when dynamic Node.js scanning is working |
| `tests/special-days.test.js` | Automated regression checks | Update when the registry's expected coverage changes |

## 3. Current initial festival/special-day set

The initial configuration contains **33 occasions only**. Other occasions from the previous broad registry (including Ambedkar Jayanti, Bathukamma, Teachers’ Day, Engineers’ Day, Children’s Day, Environment Day, Financial New Year, Andhra Pradesh Formation Day, Telugu Language Day, Karthika Purnima, Milad-un-Nabi, Akshaya Tritiya, Hanuman Jayanti and Eid-ul-Fitr) have been removed from the active configuration and their unused banner folders have been deleted. Dates use **MM-DD** (month-day).

- Happy New Year — `01-01` (`new-year`)
- Happy Bhogi — `01-13` (`bhogi`)
- Happy Makara Sankranti — `01-14` (`makara-sankranti`)
- Happy Kanuma — `01-15` (`kanuma`)
- Indian Army Day — `01-15` (`army-day`)
- Happy Republic Day — `01-26` (`republic-day`)
- Happy Maha Shivaratri — `02-15` (`maha-shivaratri`)
- Happy Holi — `03-04` (`holi`)
- Happy International Women’s Day — `03-08` (`womens-day`)
- Happy Ugadi — `03-19` (`ugadi`)
- Ramzan Mubarak — `03-20` (`ramzan`)
- Happy Sri Rama Navami — `03-27` (`ram-navami`)
- Good Friday — `04-03` (`good-friday`)
- Happy Easter — `04-05` (`easter`)
- Happy Labour Day — `05-01` (`labour-day`)
- Happy Mother’s Day — `05-10` (`mothers-day`)
- Happy Bakrid (Eid-ul-Adha) — `05-27` (`bakrid`)
- Muharram — `06-16` (`muharram`)
- Happy Father’s Day — `06-21` (`fathers-day`)
- National Doctors’ Day — `07-01` (`doctors-day`)
- Happy Independence Day — `08-15` (`independence-day`)
- Happy Varalakshmi Vratham — `08-21` (`varalakshmi-vratham`)
- Happy Raksha Bandhan — `08-28` (`raksha-bandhan`)
- Happy Krishna Janmashtami — `09-04` (`krishna-janmashtami`)
- Happy Vinayaka Chavithi — `09-14` (`vinayaka-chavithi`)
- Gandhi Jayanti — `10-02` (`gandhi-jayanti`)
- Happy Vijayadashami — `10-20` (`vijayadashami`)
- Police Commemoration Day — `10-21` (`police-commemoration-day`)
- Sobhakrita Anniversary — `10-23` (`sobhakrita-anniversary`)
- Happy Diwali — `11-08` (`diwali`)
- International Men’s Day — `11-19` (`mens-day`)
- National Farmers’ Day — `12-23` (`farmers-day`)
- Merry Christmas — `12-25` (`christmas`)

The Sobhakrita anniversary is configured as `10-23` (23 October), normalized from the supplied `23-10` because the system uses `MM-DD`. Islamic occasion entries use easy-to-recognize canonical names (`ramzan`, `bakrid`, `muharram`) and support common aliases too.

### Important date note

The configured dates are the requested initial values, not a guarantee that every festival falls on the same Gregorian date every year. Hindu lunar-calendar festivals and Islamic observances such as Ramzan, Bakrid/Eid-ul-Adha and Muharram can move between Gregorian dates. Review and update their `date` values annually using a reliable local calendar. The current engine uses recurring `MM-DD` values and does not calculate lunar dates automatically.

## 4. Islamic festival names and folder aliases

The canonical folders in the initial setup are `ramzan`, `bakrid`, and `muharram`. Common alternatives are recognized by the dynamic banner API and preview URL:

| Occasion | Canonical folder / preview | Supported aliases |
|---|---|---|
| Ramzan | `ramzan` | `ramadan`, `ramazan`, `ramzan-eid` |
| Bakrid | `bakrid` | `eid-ul-adha`, `eid-al-adha`, `eid-ul-azha`, `bakri-eid` |
| Muharram | `muharram` | `muhharam`, `moharram` |

Only canonical folders are created in the initial ZIP, so the project does not contain empty duplicate alias folders. If you already have an image folder using an alias name, you may keep/create that alias folder alongside the canonical folder; the dynamic Node.js banner endpoint scans configured aliases too, and the carousel combines images from the canonical and alias folders. For example, `public/banners/eid-ul-adha/` is accepted for Bakrid. Alias folder names must be lowercase and hyphenated as listed. For static-only hosting without the dynamic API, update the fallback manifest when adding an alias folder.

## 5. Add a new festival or special day

Example: adding `local-community-day` on 18 December.

### Step 1 — Add a configuration entry

Open `public/config/special-days.config.json`. Add an object inside the `specialDays` array, separated from neighboring objects by a comma:

```json
{
  "date": "12-18",
  "slug": "local-community-day",
  "folder": "local-community-day",
  "titleTe": "స్థానిక వేడుక శుభాకాంక్షలు",
  "titleEn": "Happy Local Community Day",
  "messageTe": "మీ అందరికీ ఆనందం, శాంతి, అభివృద్ధి కలగాలి.",
  "messageEn": "Wishing everyone happiness, peace and progress."
}
```

Rules:

- `date` must be valid `MM-DD`, for example `12-18`, not `18-12`.
- `slug` and `folder` should match and use lowercase letters, numbers and hyphens only. Do not use spaces in folder names.
- Keep `titleTe`, `titleEn`, `messageTe` and `messageEn` non-empty. Use Telugu text for the Telugu fields and English for English fields.
- Use a unique slug. Avoid duplicate dates unless two occasions genuinely share that date; same-date occasions are supported and their images are combined.
- Preserve valid JSON syntax: quote strings, and place commas between objects (but not after the final object).

### Step 2 — Create the image folder

Create this folder:

`public/banners/local-community-day/`

Put one or more images inside it, for example:

- `public/banners/local-community-day/banner-01.webp`
- `public/banners/local-community-day/banner-02.png`

Supported formats: `.webp`, `.png`, `.jpg`, `.jpeg`. Keep filenames simple and avoid leading dots. The scanner supports spaces, parentheses and Unicode filenames, but simple filenames are easier to maintain.

Suggested design size: **1920 × 600 px** for a wide desktop banner. Your existing 16:9 images can also be used; the banner styling preserves the full image and fills the surrounding area with a blurred background. Keep important text/logos away from the extreme edges and make sure any text is legible on mobile.

### Step 3 — Upload the changes

Upload the edited JSON file and the new image folder to the same relative locations on GoDaddy. No Node command, cron job, scheduled task or manifest regeneration is required when the dynamic Node.js endpoint is available.

### Step 4 — Preview the occasion

Open your homepage with a preview query parameter:

`https://YOUR-DOMAIN/?festival=local-community-day`

Replace `YOUR-DOMAIN` with your actual domain. The preview uses the slug/folder and shows the images even when the occasion's date is not today. Remove the query parameter to return to normal date-driven behavior.

### Step 5 — Verify

- Confirm the image files exist in the correct folder on the server.
- Open `https://YOUR-DOMAIN//api/banners` in a browser and check that the response contains the new folder and image paths.
- Open the preview URL and confirm the image is visible.
- If it does not appear, check JSON validity, spelling/case of the folder and slug, supported image extension, upload path, Node.js app availability and browser cache.

## 6. Add or replace images for an existing occasion

1. Open `public/banners/<existing-slug>/`.
2. Upload another supported image or replace/delete the old image.
3. Upload the changed folder to GoDaddy.
4. Refresh the preview URL. The Node.js endpoint scans the directory dynamically, so no manifest regeneration is needed.

When two or more images are found, the carousel rotates automatically every `autoScrollMs` milliseconds (default 4500 ms). Users can also click the dots or swipe on touch screens. The carousel pauses while the pointer is over it or the browser tab is hidden.

## 7. Change a festival date or message

1. Edit the relevant object in `public/config/special-days.config.json`.
2. Update `date` using `MM-DD`, and/or edit the four title/message fields.
3. Upload the updated JSON file.
4. Preview with `?festival=<slug>` and verify the displayed banner.

No folder change is needed unless the slug/folder changes. If you rename a slug/folder, rename the corresponding `public/banners/<slug>/` folder too and update the `slug` and `folder` values in the config.

## 8. Carousel settings

The `settings` object at the top of `special-days.config.json` controls:

- `autoScrollMs`: delay between slides in milliseconds (default `4500`).
- `transitionMs`: slide animation duration in milliseconds (default `450`).
- `updatesMode`: `fallback` shows general updates only when there is no festival image; `merge` also appends general updates after active festival images.
- `showCaptionOverlay`: `true` shows configured text over festival images; `false` hides the text overlay.

## 9. Testing before publishing

From the project root, run:

```bash
npm test
```

The special-days test is also runnable directly:

```bash
node tests/special-days.test.js
```

For a local preview, use the project's supported local server. Do not rely on opening the HTML file directly with `file://`, because the engine fetches JSON and banner markup over HTTP.

## 10. Troubleshooting

- **No banner:** check whether today's `MM-DD` matches an entry and whether that folder has images. The banner intentionally remains hidden if neither festival images nor general update images exist.
- **Only one image:** ensure the images are all inside the same occasion folder, use supported extensions, and verify `//api/banners` lists all of them.
- **Dots but no auto-scroll:** auto-scroll only runs when there are at least two valid images. Check the browser console for failed image requests.
- **Wrong occasion date:** review the date value and remember that the engine does not compute movable lunar dates automatically.
- **API returns an error:** verify the Node.js app is running and `/api/banners`, `public/config/special-days.config.json`, and `public/banners/` were uploaded to their expected locations.

## 11. Files that normally do not need editing

For routine new-festival setup, you only need to change:

1. `public/config/special-days.config.json`
2. Add `public/banners/<slug>/` with image files

The API, JavaScript engine, CSS, HTML partial, and fallback manifest do not normally need to be changed.
