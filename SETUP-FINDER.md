# Daily finder setup (new people every day, same list on phone and laptop)

Do these once, on your laptop, in order.

---

## 1. Vercel: add the shared list storage (free, 3 min)

1. Open **vercel.com** > your project **engage-assistant-tarb** > **Storage** tab.
2. Click **Create Database** (or **Browse Marketplace**) > choose **Upstash** > **Redis** > **Continue**.
3. Pick the **Free** plan, any region near you (e.g. Mumbai or Singapore), click **Create**.
4. When it asks which project to connect, choose **engage-assistant-tarb** and keep all environments ticked > **Connect**.

Vercel adds the storage keys for you. You don't type anything.

## 2. Vercel: check your LinkedIn keys are there (2 min)

Project > **Settings** > **Environment Variables**. You should see:
`LINKEDIN_CLIENT_ID`, `LINKEDIN_CLIENT_SECRET`, `APP_KEY`, `SITE_URL` (= `https://engage-assistant-tarb.vercel.app`)
and now also some `KV_...` or `UPSTASH_...` keys from step 1.
If the 4 LinkedIn ones are missing, add them (same values as on Netlify).

## 3. Optional: AI-written comments (5 min, costs a few cents a day)

Without this, the app finds people and you type each comment yourself.
1. Go to **console.anthropic.com** > sign up > **Billing**: add a small amount (e.g. $5).
2. **API Keys** > **Create Key** > copy it.
3. Vercel > **Environment Variables** > add `ANTHROPIC_API_KEY` = your key (tick **Sensitive**).

## 4. Upload the new version (2 min)

1. Unzip **engage-vercel.zip** and **replace** your old engage-vercel folder on the Desktop.
2. Open `cmd` in that folder and run:
```
npx vercel --prod
```

## 5. Update the Chrome extension (2 min)

1. Unzip **engage-extension.zip**. **Replace everything** in your old extension folder with these files.
2. **chrome://extensions** > Engage helper > **reload**. It should say **2.0.0**.
3. Close and reopen any Engage and LinkedIn tabs.

## 6. Use it

**Laptop (once a day):**
1. Open **https://engage-assistant-tarb.vercel.app**.
2. First time only: scroll down > **Auto-post** > type your **APP_KEY** > **Connect LinkedIn** > Allow.
3. Tap **Find matches** (top right). A LinkedIn tab opens, searches with your settings, and closes itself after about a minute.
4. New people (80%+ or your level) appear in **To do**.

**Phone:**
1. Open the Engage app. First time only: **Auto-post** > type your **APP_KEY** > **Connect LinkedIn**.
2. The same people show up. **Send > Yes** posts your comment.

**Changed your settings (e.g. Pharma)?** Tap **Find matches** again on the laptop. New people for the new settings appear.

---

## Good to know

- The finder does at most 3 LinkedIn searches per tap and reads about 30 posts. Keep it to once or twice a day.
- People asking for jobs, job ads and company pages are skipped automatically.
- If **Find matches** says "runs on your laptop", you're on the phone or the extension isn't installed or loaded.
