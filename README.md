# A Day in the Life of Kingston the Cat

**Read it: https://saadcaffeine.github.io/kingston-zine/**

A hand-drawn zine about one cat's morning, as a page-turning book for phones and computers.

## Publish it

1. Create a GitHub repository called `kingston-zine` and push this folder to `main`.
2. Open **Settings > Pages**, choose **Deploy from a branch**, then `main` and `/docs`.

There is no build step. If you use another repository name or a custom domain, change the address above and the three addresses near the top of `docs/index.html` (they are only used for link previews).

To try it locally: `python3 -m http.server 8000 -d docs`, then open http://localhost:8000.

## What is where

| Path | What it is |
| --- | --- |
| `docs/index.html` | The pages: image, description, time and link name |
| `docs/reader.js`, `docs/style.css` | Layout, time strip, fold-outs, background colour (`--desk`) |
| `docs/pages/` | Cleaned page images, made by the script below |
| `docs/vendor/` | [page-flip](https://github.com/Nodlik/StPageFlip) 2.0.7 (MIT), kept locally so nothing loads from a CDN |
| `docs/fonts/` | Familjen Grotesk (OFL) |
| `docs/photos/` | The original photos, shown under "View sources" |
| `tools/prepare_pages.py` | Turns the photos into flat, evenly lit pages |

## Replace a page

Put the new photo or scan in `docs/photos/`, update that page's corners in `tools/prepare_pages.py`, and empty its `hide` list if no fingers are in the shot. Then:

```bash
pip install opencv-python-headless numpy
python3 tools/prepare_pages.py
```

Worth retaking:

- **Cover:** a thumb covers the signature, so it is missing.
- **10:20 fold-out:** the photo stops partway down the lower panel.
- **11:00:** a thumb shadow smudges the "11".

## Link to a page

Add `#6am`, `#8am`, `#awake`, `#9am`, `#10-20am`, `#10-40am`, `#11am`, `#noon` or `#end` to the address.
