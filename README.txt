ENTERPRISE PRACTICE — FRIENDS VERSION 1.2.0

Refined typography, navigation, reading tables and practice layouts. Existing browser-saved work uses the same storage key.

A separate basic website containing only:
- The same 10 focused Part A and Part B notes.
- Three spreadsheet practices: Dispatch orders, Event bookings, Service adjustments.
- Two Part B practices: FreshChoice Supermarket and BeanStreet Cafés.

Answers, spreadsheet inputs, filters and read-note checks save in the current browser's local storage. There is no visitor account or cloud progress database. No personal progress is included. Optional private GitHub usage statistics are disabled until you configure the server; they never upload study notes, formulas or answers. See ANALYTICS-SETUP.txt. Clearing site data or using another browser/device starts with a separate copy. Browser private mode may remove data when closed.

TO SHARE A LINK
Extract the ZIP and upload its contents to a separate GitHub repository. Create a NEW Vercel project for this version, choose Other, leave the build command empty and use the repository root. There is no build step. No environment variables are needed for the study app. Optional usage statistics need the server environment variables listed in ANALYTICS-SETUP.txt. Share that project's URL with friends. Keep your personal study website in its existing project.

For a local preview: run python3 -m http.server 8771 in this folder and open http://127.0.0.1:8771. Use the same URL and browser to return to saved drafts.

The spreadsheet tool is a focused teaching calculator. Formula checks are practice feedback. Part B worked responses are guides for checking your own writing, not automatic exam grades. All practice datasets are fictional.

OPTIONAL USAGE REPORTS
The api/usage.js server endpoint can save usage counters to a separate private GitHub repository. The report template is in private-stats-repository/. Follow ANALYTICS-SETUP.txt; this has not been connected to a live account. The collector refuses public repositories. Without setup or if the service is unavailable, study practice still works.
