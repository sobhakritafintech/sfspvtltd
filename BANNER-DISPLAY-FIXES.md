# Banner display and sizing

- Desktop banner uses a consistent 250–310 px height, with 300 px at wide desktop widths to match the compact reference layout.
- Tablet banner scales to approximately 220–270 px; mobile banner uses 180 px.
- Each image fills the fixed banner frame using `object-fit: cover` and centered positioning. This avoids a tall image stretching the page, but it crops parts of images that are not wide enough for the banner ratio. Keep important text and faces near the horizontal center and within the middle 50% of image height.
- Recommended source artwork: 1920 × 600 px (or wider than 3:1). For a 300 px displayed banner, create the artwork with key text and faces away from the top/bottom edges because the carousel uses a center crop.
- Automatic rotation continues every 4.5 seconds when at least two images are available; dots remain clickable and mobile swipe is supported.
- Preview a configured occasion at `/?festival=diwali`.

## Adding images

Put supported `.webp`, `.png`, `.jpg`, or `.jpeg` images into the appropriate `public/banners/<occasion-folder>/` folder. The banner endpoint discovers available images; the carousel will rotate through all discovered images for the active occasion.
