# Private Enterprise usage reports

Use this folder as the root of a **separate private GitHub repository**. Do not deploy this repository to Vercel or enable GitHub Pages. Keep it private: a dotfile or an unusual filename in a public repository is still public.

The website's Vercel function writes pseudonymous usage snapshots to `sessions/`. This workflow produces two private summary files:

- **USAGE.md**: readable browser counts, visits, active time, sections and daily totals.
- **stats.json**: the same aggregate figures as JSON. It contains no visitor identifiers.

Reports update hourly, or immediately when you choose **Actions → Update private usage report → Run workflow**. Scheduled Actions may run later than the scheduled minute. Snapshots normally update every 10 minutes and on leaving or hiding the page. Very short visits, failed requests and offline exits can be missed.

One visit means one page load. A reload is another visit. A unique browser is an estimate based on a random browser identifier; one person can use several browsers and a shared browser can represent several people. Visible, focused time stops counting after 90 seconds without interaction. It measures activity, not learning or task completion. Daily totals use the visit start date in Sydney, including time from visits crossing midnight.

No study notes, entered formulas, written answers, names, emails or raw IP addresses are written by this application. Anonymous browser hashes exist only in the private session records, not the aggregate reports. Hosting providers still handle normal network requests.

See `ANALYTICS-SETUP.txt` in the website package for the Vercel settings. Do not put access tokens in this repository. Rotating `USAGE_HASH_SECRET` starts a new set of browser identifiers and changes all-time visitor estimates.
