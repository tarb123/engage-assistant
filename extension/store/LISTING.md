# Chrome Web Store: what to paste where

Upload file: `store\engagement-assistant-helper-2.3.1.zip`
Developer dashboard: https://chrome.google.com/webstore/devconsole

---

## 1. Store listing tab

**Name** (comes from the zip): Engagement Assistant Helper

**Summary** (comes from the zip):
Companion for Engagement Assistant: finds like-minded LinkedIn posts and types the comments you approve into LinkedIn.

**Description** (paste this):

```
Engagement Assistant Helper is the Chrome companion for Engagement Assistant (https://engagement-assistant.vercel.app).

Engagement Assistant suggests LinkedIn posts from people who match your interests and drafts a short comment for each one. This helper does the typing for you on your laptop:

• Find matches: searches LinkedIn for recent posts that match the roles, industries and regions you chose.
• Write your comment: when you approve a comment in the app, LinkedIn opens on that post with your comment already in the comment box. You click LinkedIn's Comment button to post it.
• Keeps your list up to date: once your comment appears under the post, the app marks it as commented.

You stay in control. The helper never posts anything you have not approved, never reads your messages, and only works on LinkedIn and the Engagement Assistant app.

How to use it
1. Add the helper to Chrome.
2. Open https://engagement-assistant.vercel.app and sign in with LinkedIn.
3. Check the chip next to Find matches. It says "Auto-comment on".
4. Click Find matches, choose a comment, press Send, then Yes.
```

**Category:** Productivity → Workflow & Planning
**Language:** English

**Store icon (128 × 128):** `icons\icon-128.png`
**Screenshot (1280 × 800):** `store\screenshot-1280x800.png`
**Small promo tile (440 × 280):** `store\promo-tile-440x280.png`

**Official URL / Homepage URL:** https://engagement-assistant.vercel.app
**Support URL:** https://engagement-assistant.vercel.app

---

## 2. Privacy tab

**Single purpose** (paste this):

```
Helps users of the Engagement Assistant app comment on LinkedIn posts: it finds posts that match the user's chosen interests and types the comment the user approved in the app into that post's LinkedIn comment box.
```

**Permission justification: storage**

```
Holds the comment the user just approved in the app until the LinkedIn post page opens, and holds the result (posted, failed or deleted) until the app reads it. Stored only on the user's computer.
```

**Permission justification: host permission (linkedin.com, lnkd.in)**

```
linkedin.com: to search for matching posts and to type the user's approved comment into the comment box on the post page. lnkd.in: to turn LinkedIn short links into the full post link so the app knows which post it is.
```

**Content script on engagement-assistant.vercel.app** (if asked):

```
Connects the Engagement Assistant web app to the helper, so the app can hand over the approved comment and receive the result.
```

**Remote code:** No, I am not using remote code.

**Data usage**: tick these:
- Personally identifiable information (name and LinkedIn profile of post authors shown in the app)
- User activity (which posts were commented on)
- Website content (text of LinkedIn posts)

Then tick all three statements:
- I do not sell or transfer user data to third parties, outside of the approved use cases
- I do not use or transfer user data for purposes that are unrelated to my item's single purpose
- I do not use or transfer user data to determine creditworthiness or for lending purposes

**Privacy policy URL:** https://engagement-assistant.vercel.app/privacy.html

---

## 3. Distribution tab

**Visibility:** Unlisted (only people with the link can find and install it)
**Regions:** All regions
**Pricing:** Free

---

## 4. After it is approved

Copy the store link (https://chromewebstore.google.com/detail/...) and send it to me. I will add an "Add the helper to Chrome" button to the app, shown on laptops that do not have the helper yet.
