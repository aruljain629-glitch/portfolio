# Arul Jain portfolio

Static site: index.html, the img folder and _redirects. No build step.

Short links (handled by Cloudflare Pages through _redirects):
- /li     -> home page, tagged utm_source=linkedin
- /r      -> home page, tagged utm_source=resume (use this one for the printed QR code)
- /apply  -> home page, tagged utm_source=application

## Publish for free
1. GitHub: make a new public repository (for example "portfolio"). Click "uploading an existing file" and drag in everything in this folder (index.html, img, _redirects, README.md). Commit.
2. Cloudflare: sign up free at dash.cloudflare.com. Go to Workers & Pages > Create > Pages > Connect to Git. Pick the repository.
3. Build settings: Framework preset None, build command empty, output directory "/". Deploy.
4. Your site is live at https://<project-name>.pages.dev. The project name you choose here sets that address.
5. Analytics (free): sign up at goatcounter.com, pick a code (for example "aruljain"). Copy the one-line script it gives you, paste it in index.html under the line that starts with "<!-- ANALYTICS", and commit. GoatCounter shows visits, pages, and where people came from, including the utm_source tags (linkedin, resume, application).
   Optional: Cloudflare Web Analytics (Pages project > Metrics > enable) also works with one click, but GoatCounter is the one that splits visits by utm_source.

To update the site later, upload the changed files to the repository; Cloudflare redeploys by itself.
