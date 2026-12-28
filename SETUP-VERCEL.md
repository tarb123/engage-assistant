# Engage on Vercel (free) with auto-post

Your new app link will be: **https://engage-assistant-tarb.vercel.app**

---

## 1. LinkedIn: add the new return link (1 min)

1. Open your LinkedIn app > **Auth** tab.
2. Under **Authorized redirect URLs**, click the pencil > **Add redirect URL**, paste:
   `https://engage-assistant-tarb.vercel.app/api/li-callback`
3. Click **Update**. (You can leave the old Netlify one there.)

---

## 2. Upload to Vercel (5 min)

1. Unzip **engage-vercel.zip** onto your Desktop.
2. Open the **engage-vercel** folder (you should see `api`, `lib`, `public`, `package.json`).
3. Click File Explorer's address bar, type `cmd`, press Enter.
4. Type each line, press Enter, and **wait** until `engage-vercel>` comes back before the next one:

```
npx vercel login
```
- If asked "Ok to proceed? (y)" type **y** and Enter.
- Choose **Continue with Google** (or how you normally log in to Vercel) and finish in the browser.

```
npx vercel --prod
```
Answer the questions like this (use arrow keys + Enter):
- **Set up and deploy?** > **Y**
- **Which scope?** > your own account
- **Link to existing project?** > **N**
- **Project name?** > type `engage-assistant-tarb`
- **In which directory is your code located?** > just press Enter (`./`)
- **Want to modify these settings?** > **N**

Wait for **Production: https://...vercel.app**. Note the link it shows.
If it is NOT `https://engage-assistant-tarb.vercel.app`, send Claude a screenshot first.

---

## 3. Add the 4 keys on Vercel (5 min)

1. Open **vercel.com**, click the **engage-assistant-tarb** project > **Settings** > **Environment Variables**.
2. Add each one (Key, Value, keep **Production** ticked) > **Save**:

| Key | Value | Sensitive |
|---|---|---|
| `LINKEDIN_CLIENT_ID` | your LinkedIn Client ID | no |
| `LINKEDIN_CLIENT_SECRET` | your LinkedIn Primary Client Secret | **yes** |
| `APP_KEY` | the same password you made for Netlify | **yes** |
| `SITE_URL` | `https://engage-assistant-tarb.vercel.app` | no |

3. Back in the black window, run once more so the keys take effect:
```
npx vercel --prod
```

---

## 4. Update the Chrome extension (1 min)

1. In your **engagement-assistant-extension** folder, replace **manifest.json** and **app-bridge.js** with the new ones.
2. **chrome://extensions** > reload the Engagement Assistant Helper. It should say **1.3.0**.

---

## 5. Start using it

**Laptop**
1. Open **https://engage-assistant-tarb.vercel.app** and bookmark it.
2. Do the quick setup (your name and choices). This new link starts fresh.
3. Scroll down > **Auto-post (LinkedIn connection)** > type your **APP_KEY** > **Connect LinkedIn** > **Allow**.
4. You should see **Connected as Tarb Mohsin**.

**Phone**
1. Remove the old Engage icon.
2. Open **https://engage-assistant-tarb.vercel.app** in Chrome > **Install app**.
3. Do the setup, then **Connect LinkedIn** the same way.

**Test:** Send > Yes on one person. It should post in a few seconds and show **Commented · verified**.

---

## Updating later

Run `npx vercel --prod` in the engage-vercel folder. No credits run out for normal use on the free plan.
