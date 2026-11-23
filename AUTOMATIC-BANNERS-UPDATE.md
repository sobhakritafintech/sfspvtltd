# Automatic banner updates

The project runs as a Node.js application. The `/api/banners` endpoint in `server.js` scans the configured special-day folders and `public/banners/updates` at request time. No PHP endpoint or manual manifest regeneration is required.

To add a banner, place a supported `.webp`, `.png`, `.jpg`, or `.jpeg` image in the relevant folder under `public/banners/` (for example `public/banners/diwali/` or `public/banners/updates/`). Keep filenames simple and verify the image appears at the next page load. Deploy the updated image folder to the Node.js application root and restart the app if your hosting caches static files.
