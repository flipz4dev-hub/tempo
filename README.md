# Tempo — offline workout log for iPhone

Tempo is a web app you install from Safari onto your Home Screen. You don't need the App Store, a Mac or a developer account. After the first visit it works with no internet connection. All your data stays on the phone.

It's plain HTML, CSS and JavaScript, so there's nothing to build or install. You just put the files online once so your iPhone can download them.

---

## 1. Put it online (free, one time)

The iPhone has to load the app once over **https**. That's what turns on offline mode and "Add to Home Screen". GitHub Pages is free and works from any Windows PC:

1. Unzip `tempo.zip`. You should have a folder that holds `index.html`, `sw.js`, `manifest.webmanifest` and the `css`, `js` and `icons` folders.
2. Sign in at **github.com** (or create a free account).
3. Click **+ → New repository**. Name it `tempo`, set it to **Public** and click **Create repository**.
4. On the empty repository page, click **uploading an existing file**.
5. Open the unzipped folder in File Explorer, select **everything inside it** (Ctrl+A) and drag it onto the upload page. Drag what's *inside* the folder, not the folder itself. Then click **Commit changes**.
6. Go to **Settings → Pages**. Under *Build and deployment*, choose **Deploy from a branch**, pick **main** and **/ (root)**, then click **Save**.
7. Stay on the **Settings → Pages** screen. Wait a minute or two, then refresh the page (F5). When the site is ready, a box at the **top of the Pages screen**, just under the "GitHub Pages" heading, says **"Your site is live at"** followed by your address, with a **Visit site** button beside it. The address looks like this:
   `https://YOUR-USERNAME.github.io/tempo/`
   (`YOUR-USERNAME` is your GitHub username, all lower case.)
   - **No box yet?** It's still building. Open the **Actions** tab at the top of the repository. You'll see a run called **"pages build and deployment"**. A yellow dot means it's still working. A green tick means it's finished, so go back to Settings → Pages and refresh.
   - **Finding it again later:** on your repository's main page, look in the right-hand column under **Deployments** and click **github-pages**. The page that opens shows the link.
   - Click **Visit site** to check it opens on your PC, then type the same address into Safari on your iPhone (or send it to yourself).

> The repository only holds the app's code. Your workouts never leave your phone.

**Another option:** Netlify Drop (app.netlify.com/drop). Sign in, drag the unzipped folder onto the page and you get an https link.

## 2. Install it on your iPhone

1. Open the link in **Safari**. Other browsers can't add web apps to the Home Screen on all iOS versions.
2. Tap **Share** (the square with an arrow) → **Add to Home Screen** → **Add**.
3. Open **Tempo from the Home Screen icon** once while you're online. It saves itself for offline use.
4. That's it. It now opens and works in airplane mode.

**Always use the Home Screen icon, not a Safari tab.** iOS keeps separate storage for the installed app and for Safari, so workouts logged in a Safari tab won't show up in the Home Screen app.

## 3. Your data

- Everything is stored in the app's local storage **on that iPhone only**. Nothing is synced or backed up for you.
- If you remove the Home Screen icon or clear Safari's website data, your data is deleted. Use **Settings → Export backup (JSON)** now and then and save the file to Files or iCloud Drive. You can restore it with **Import backup**.
- **Settings → Export sets (CSV)** gives you a spreadsheet of every set.
- The app starts with **example data** (marked "Example") so you can see how it works. Remove it in Settings, or with the button on Home.

## 4. Updating the app later

If you change any file:

1. In `sw.js`, raise the version, e.g. `tempo-v1.0.0` → `tempo-v1.0.1`.
2. Upload the changed files to the same GitHub repository (Add file → Upload files).
3. Open Tempo on your phone while online. A "new version is ready" message appears. Tap **Reload**.

Your logged data isn't affected by updates.

## Try it on your PC first (optional)

Service workers need a real web server, so double-clicking `index.html` won't work fully. If you have Python installed:

```
cd path\to\tempo
python -m http.server 8000
```

Then open http://localhost:8000 in Chrome or Edge.

---

## What's in it

| Screen | What you can do |
| --- | --- |
| **Home** | Start a workout in one tap, see pinned and recent routines, this week, your last workout, a recent best, and an optional "recently worked" estimate |
| **Workout** | Log sets with big +/− controls (or type and press Enter), tick sets off, edit or remove sets, use a rest timer (pause, ±15 s, skip, optional beep), add, reorder or remove exercises, make supersets, pause, finish or discard. Every change is saved straight away, so closing or refreshing loses nothing |
| **Routines** | Create, rename, duplicate, pin, edit and delete routines, with targets for sets, rep ranges, rest and notes |
| **Exercise library** | 41 built-in exercises, search, and filters for muscle, equipment and type. Create your own |
| **History** | Search and filter by routine and date, open any workout to see every set, repeat it, save it as a routine, or delete it |
| **Progress** | Per-exercise charts (estimated 1RM, top weight, reps, volume) over 1M–All, personal records with dates, recent sessions. You need at least 2 sessions before a trend is shown |
| **Body** | Optional bodyweight and waist log, kept separate from training numbers |
| **Settings** | kg/lb, system/light/dark theme, rest defaults, export/import, remove example data, erase everything |

### Project layout

```
index.html            app shell
manifest.webmanifest  install info (name, icons)
sw.js                 offline cache, bump VERSION after changes
css/app.css           all styles (light and dark themes)
js/app.js             router, tab bar, theme, timers
js/storage.js         local persistence only, swap this out to add sync later
js/state.js           data models and changes (routines, history, settings…)
js/workout.js         active-workout logic (sets, rest timer, supersets, finish)
js/stats.js           estimated 1RM, volume, records, weekly summary
js/library.js         built-in exercises, add more here
js/sample.js          example data
js/ui.js              icons, sheets/dialogs, toasts, charts
js/views/*.js         one file per screen
```

Estimated 1RM uses the Epley formula (weight × (1 + reps ÷ 30)) on sets of 1–12 reps. It's labelled as an estimate everywhere it appears.

### Known limits

- The rest-timer sound only plays while Tempo is open on screen. Web apps on iOS can't schedule alerts while closed or locked. The timer still keeps correct time, so when you come back it shows the right time left.
- There's no cloud sync or account. Use export/import to move data between phones.
