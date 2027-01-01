# Feedback reports and installing the app (0.21.0)

## Report a problem
A 💬 button in the header (and a link in the footer) opens a form on **every page**. It records the page, the step number (read from the playback bar, for example "Step 5 of 12"), the device and the theme, and asks for: kind of problem, step, what the reader was doing and which numbers they used, what confused them, what they expected, and their level (beginner, some experience, comfortable). Email is optional. Every other box is required.

### Checks before anything is sent (in the browser, `src/app/feedback.ts`)
- Every required box filled; minimum length and word count per box.
- Text must look written by a person: no key-mashing (`asdfgh`), no repeated characters, no mostly-repeated words, not mostly digits or symbols, at most one link.
- A hidden field that people never see; if it is filled, the report is quietly dropped.
- One report a minute and five a day from one browser.
- The service (Web3Forms) adds its own spam filtering on top.
These checks stop careless and automatic junk. They cannot judge whether a report is correct.

### What you receive
An email whose subject looks like
`[ConceptLab] [Confusing step] Binary search - Step 5 of 12`
and whose body lists the type, page, step, level, the three answers, contact, page link, device and theme.

### Switching sending on (2 minutes, free)
1. Go to web3forms.com, enter your email, and copy the **access key** they email you. The key is meant to be public; it can only send mail to you.
2. In Vercel: Project, Settings, Environment Variables, add `VITE_FEEDBACK_KEY` = the key (all environments). Optionally add `VITE_FEEDBACK_EMAIL` = your address (used for an "Open in my email app" fallback). Redeploy.
3. For local runs put the same lines in a `.env.local` file (it is git-ignored, never commit it).
Without the key the button still says "Send report", but it opens a ready-written Gmail message to the site owner (and copies the text), so nothing is lost. The reader presses Send in Gmail.

### Keeping the mail organised (Gmail)
Search `subject:[ConceptLab]`, choose "Create filter", tick **Apply the label** (new label `ConceptLab`) and **Skip the Inbox** if you like. For separate labels, make filters on `subject:"[ConceptLab] [Confusing step]"`, `subject:"[ConceptLab] [Wrong answer]"` and so on.

### Privacy
Only the form's contents, the page link and the device description are sent, to Web3Forms and then to you, and only when the reader presses Send. No account, no cookies, no tracking. The footer says so.

## Install as an app
The 📲 button (next to Search) installs the site to the home screen. On Chrome and Edge it opens the real install prompt. On iPhone/iPad (Safari has no prompt) and anywhere the prompt is not offered, it shows step-by-step instructions for that device first, then the others. The button disappears once the site runs as an installed app.
Files: `public/manifest.webmanifest`, `public/icon-192.png`, `icon-512.png`, `icon-maskable-512.png`, `apple-touch-icon.png`, tags in `index.html`, logic in `src/app/install.ts` and `components/InstallButton.tsx`.
