Build me "Video Studio": a web dashboard where I, my boss and our team can make short animated videos by picking options instead of writing code.

## Where this comes from

- I already made one video this way: `C:\Users\del\Desktop\engage-vercel\promo-video\engage-assistant-9x16.mp4`.
  - It's 30 s, 9:16, bold words cut on a 120 BPM beat, real app screens with a tapping cursor, click/whoosh/pop sounds, and an end card.
  - It's a HyperFrames project: `index.html`, plus scenes in `compositions/` (hook, pick, match, limit, flip, studio, endcard), the plan in `SPEC.md`, and sounds in `assets/sfx/`.
  - Read all of it first. It is the quality bar and the first template.
- My boss saw it and wants the whole team to make videos like it for any topic or product, choosing everything from menus.
- These skills are installed in `C:\Users\del\.claude\skills`:
  - `hyperframes` (and `hyperframes-cli`, `hyperframes-registry`, `media-use`)
  - `bang-motion`
  - `ffmpeg-skill`

  Load `hyperframes` and `bang-motion` before designing anything. Their rules (not a slide deck, words fill the frame, safe zones, deterministic timing, real UI only) must be built into the dashboard so every user gets a good video without knowing the rules.
- My PC:
  - Windows 10, Node 26, Python 3.15.
  - FFmpeg 9.1 from winget. It's at `C:\Users\del\AppData\Local\Microsoft\WinGet\Packages\Gyan.FFmpeg_Microsoft.Winget.Source_8wekyb3d8bbwe\ffmpeg-9.1-full_build\bin`, and may not be on PATH in your shell.
  - No NVIDIA GPU, no WSL, no Docker.
- My other app, `C:\Users\del\Desktop\engage-vercel`, is live on Vercel's Hobby plan and already uses all 12 of its serverless functions. Don't add anything to it. Build Video Studio as its own project in `C:\Users\del\Desktop\video-studio`.

## The main way to use it: answer a few questions, get a video

This is the most important feature. It works exactly the way Claude made my video:

- I gave Claude a link.
- Claude studied the site.
- It asked me about 7 short questions with buttons, a recommended answer first.
- Then it made the whole video by itself: it wrote the plan, built the scenes, added the sounds, checked its own work, fixed the problems and rendered the MP4.

The dashboard's home screen must do the same.

**Step 1: the user tells the app what the video is about, in any way they like.** One simple "What's your video about?" box where they can do any of these, alone or together:
- **paste a link:** a website, a product page or a LinkedIn post;
- **type or paste text:** a description in their own words ("We're hiring 5 nurses in Lahore, apply by 30 Jan"), notes, a script, or a post they wrote;
- **upload a PDF:** a brochure, company profile, report, guide or slide deck exported as PDF;
- **upload images:** screenshots of their app, product photos, their logo, team photos, a flyer.

Show what they added as small chips (link, text, PDF, 3 images) with an × to remove each.

The app reads everything they gave and pulls out:
- the product name and what it does;
- its 2 to 4 main features, in the site's own words;
- real button and screen labels;
- the logo and brand colours;
- real numbers and claims;
- the call to action.

Only real facts from what they gave go into the video. Nothing invented.

Images they upload are used in the video as they are: screenshots become animated app scenes, photos get a push or a pop, and the logo goes on the end card.

If something important is missing, the app asks one short question for it before the 7 questions. For example, there's no logo, no call to action, or the text doesn't say what the product does.

**Step 2: the app asks the same questions Claude asked me.** One question at a time, each as big buttons with a short explanation under each choice, and the recommended choice first and marked. Answers are filled in from the link where possible:
1. **What should the video focus on?** The options are built from the features it found ("Both, comments first", "Smart comments only", "Post Studio only").
2. **Size?** 9:16 for Reels/TikTok/Shorts (recommended), 1:1, 4:5 or 16:9.
3. **How long?** About 20, 30 or 45 seconds.
4. **How should the product appear?** Real app screens animated, bold text and shapes only, or a phone mockup.
5. **Which story?** The app writes 3 different storylines for this product, each with a name, two sentences on what the viewer sees, and the first 2 seconds. The user picks one. Mine were "A morning on LinkedIn", "Your post goes live first" and "Bold words on the beat".
6. **Sound?** Clicks and whooshes only (add music when posting), with music, a voiceover, or silent. If they choose voiceover, ask next:
   - **Voice language:** English, Urdu, Arabic, Hindi, or any other.
   - **The voice itself:** male or female, with a play button to hear each.
   - **Captions:** none, the same language as the voice, or another language (for example an Urdu voice with English captions).
   - **On-screen words:** the same language as the voice, or another one.
7. **Music?** Pick from our music library (recommended, with 3 suggested tracks that fit the story, each with a play button), upload your own track, add it later in the posting app, or none.

There's always a "Something else" box for typing a different answer.

**Voiceover script: the app writes it, the user approves it.**
- When voiceover is on, the app writes the spoken script from what the user gave (link, text, PDF, images), in the chosen language.
- It writes it short enough for the length (about 2.2 English words a second), as one short phrase per scene.
- It shows the script before making the video, scene by scene. The user can edit any line, press "Write it again", or hear it read aloud.
- The video is timed to the final recording: each scene starts on its phrase, and the big words land when the voice says them.
- The on-screen words never repeat the spoken sentence word for word.

**Captions in any language:**
- Captions come from the real voice timing: the TTS word timestamps, or a transcript of an uploaded recording made with Whisper or `hyperframes transcribe`.
- They can be translated into any language the user picks.
- More than one caption language can be exported, for example English captions burned in plus Urdu and Arabic SRT files.
- Caption styles to choose from: clean bar, word-by-word highlight, big bold karaoke. They sit inside the safe zone, above the app buttons.

**Background music library:**

*Browsing*
- A music library inside the dashboard, with search and filters:
  - mood: upbeat, corporate, inspiring, calm, emotional, energetic, playful, cinematic;
  - tempo (BPM: slow, medium, fast);
  - genre;
  - length;
  - "no vocals" (on by default, so it never fights a voiceover).
- Every track has a play button, a waveform and its licence shown plainly.

*Suggestions*
- In the question flow, the app suggests 3 tracks that fit the chosen story and length. The user can hear them and pick one, or press "Show more".

*Team library*
- Users can upload tracks to a shared team library: our jingle, music we bought.
- Each upload records who added it and its licence.
- Team favourites can be starred.

*Where tracks come from*
- Only music that is safe to use in commercial social videos, with no copyright strikes.
- Research and list the real options with their licence terms and cost, free first. For example:
  - CC0 / public-domain libraries;
  - Pixabay Music;
  - Free Music Archive (CC BY tracks only, with credits);
  - the HeyGen catalog through `media-use` (free sign-in);
  - AI-generated music (MusicGen or Lyria);
  - a paid stock library.
- Never add YouTube Audio Library or popular songs unless their licence allows it.
- Keep a credits file. Show the credit line the user must post when a track needs one.

*Fitting it to the video*
- The app starts the track at a strong section, not a quiet intro, and loops it if it's shorter than the video.
- It ends it on a bar line with a 1.5 s fade under the end card.
- Cuts and big-word hits snap to the track's beat (`npx hyperframes beats`).
- With a voiceover, the music ducks under the voice (about 0.14 volume) and comes back up between lines.
- The mix is normalized to about −14 LUFS with peaks under −1 dBTP, so it sounds right on phones.
- The user can still change the volume, the start point and the fade.

**Right-to-left and other scripts must look correct:**
- Urdu, Arabic and Persian run right to left and use a proper font, for example Noto Nastaliq Urdu for Urdu and Noto Naskh Arabic for Arabic.
- Fonts are embedded with `@font-face` files, not left to the system.
- Layouts mirror where needed.
- Joined scripts are never animated letter by letter. Animate them by word or by line, because splitting letters breaks how they join.
- Test at least an English, an Urdu and an Arabic video, and look at the frames.

**Step 3: the app makes the video by itself**, showing friendly progress ("Reading your site… Writing the plan… Building scene 3 of 7… Checking… Rendering…"):
- **plan:** the scenes, every word, and the second each word and tap happens, on a beat grid;
- **build:** the scenes with the brand's colours, the real labels and the cursor taps;
- **sounds:** each sound placed on its action;
- **check:** the hyperframes check runs, plus snapshots of key frames, with fixes for anything wrong (text too small, under the app buttons, overlapping, too fast to read), checked again until clean;
- **render:** the MP4.

**Step 4: show the result.** Play the MP4 with a download button. Under it:
- "Change something" opens the full editor (below) with every scene already filled in;
- a chat box takes plain requests ("make it shorter", "change the end text", "use green") and re-renders.

This needs an AI model to read the site, write the storylines and plan, and fix problems. Use the Claude API (load the `claude-api` skill and use the latest Claude model). Give me the cost per video. Also offer a cheaper no-AI fallback where the user types the words into a template, and let me choose.

## The full editor (for people who want control)

1. **Start:**
   - pick a template (see "Templates"), or start blank, or duplicate a saved video;
   - pick the size: 9:16 (default), 1:1, 4:5 or 16:9;
   - pick the length: 15, 30, 45 or 60 s.
2. **Brand:**
   - name, logo upload (PNG/SVG), 1 to 3 brand colours (with a "pick colours from my logo" button), and website URL;
   - saved as a brand kit so the next video reuses it. Each person can have several kits.
3. **Scenes:** a vertical list of scenes the user can add, remove, reorder (drag) and duplicate. Each scene has a type:
   - **Big words:**
     - 1 to 3 short lines, with a word limit shown as they type (about 5 words a line);
     - one word can be marked as the accent;
     - entrance style: word by word blur, grey to ink, slam, slot-machine roll, or letter by letter.
   - **Number:** count-up to a number, with a label ("92% match", "3 a day").
   - **App screen:**
     - upload a screenshot, or build a card from simple parts: title, pills/chips, a button, a text box that types itself;
     - plus a big cursor that taps chosen spots (the user clicks on the preview to place each tap).
   - **Checklist / steps:** 2 to 4 items that tick in one by one. Never three cards in a row.
   - **Photo or video clip:** an upload, with a slow push or a pop-in, plus an optional line of big words.
   - **Question:** a giant question on a colour flood ("And your own posts?").
   - **End card:** the logo lands, the name wipes in, a URL or button pill pops, and a short call to action holds for at least 2 s.
4. **For each scene, also choose:**
   - the background (brand colour, white, dark, or a gradient from the brand colours, always with some slow motion);
   - the transition into the next scene: whip, zoom through a button, the object becomes the world, colour flood, iris from the click, or cut. Suggest a varied mix automatically.
5. **Sound:**
   - **Tick and effect sounds:**
     - an on/off switch per kind: click on taps, tick on checklist items, whoosh on transitions, pop on numbers and chips, typing under typed text, bass hit on the logo;
     - a master volume;
     - placed automatically on the matching action.
   - **Voiceover:**
     - the user types a script per scene or for the whole video, picks a voice (male/female, accent, speed) and hears it;
     - the video then times each scene to the voice, and words land as they're spoken;
     - or they upload their own recording;
     - optional burned-in captions in a chosen style.
   - **Music:**
     - pick from the music library (described above), upload a track, or choose "none, I'll add it in Instagram/TikTok";
     - when there is music, cuts snap to its beat;
     - a BPM setting (default 120) drives the beat grid either way.
6. **Preview:**
   - a live player next to the editor, with play, scrub and a frame counter;
   - it updates within a second of any change;
   - safe-zone guides for TikTok, Reels and Shorts can be toggled on.
7. **Check:**
   - a "Check my video" button that warns in plain words about:
     - text too small;
     - text under the app buttons;
     - a line on screen too briefly to read;
     - too many words;
     - two scenes entering the same way;
     - low contrast.
   - Offer a one-click fix for each.
8. **Export:**
   - render an MP4 (H.264 + AAC, 30 fps, full resolution) with a progress bar, and a download link when it's done;
   - also export a thumbnail (frame 0) and an SRT file when there are captions.
9. **Library:**
   - every video is saved, with its name, owner, last edited and thumbnail;
   - search, duplicate, delete, and share with the team (view or edit).

## Templates (ship at least these 4)

- **Bold words on the beat:** my existing video, rebuilt as a template where every word, colour, screen and sound is an option.
- **Product walkthrough:** an app screen with cursor taps, 3 to 5 steps, then the end card.
- **Tips / list post:** a hook question, then 3 to 5 tips, each its own layout, then a call to action. Made for LinkedIn and Reels.
- **Announcement / hiring:** a big headline, details as a checklist, then a "Apply / Learn more" end card.

Every template must pass the bang-motion and hyperframes rules on its own, with any reasonable text in it.

## How it should work technically

You decide, but before writing code show me the options with trade-offs and your recommendation. Here are mine to start from:

- **Preview:** the same HTML/GSAP scene code that renders the MP4 runs in the browser preview, driven by a seekable timeline, so the preview and the MP4 match frame for frame.
- **Rendering:** with `hyperframes render`, which needs headless Chrome and FFmpeg, so not inside a Vercel function.
  - Recommend where it runs:
    - (a) a small render worker on my PC that the dashboard sends jobs to;
    - (b) a cheap always-on server or container (name the provider and monthly cost);
    - (c) a hosted render service.
  - Also consider an in-browser fast export (canvas + MediaRecorder) as a fallback.
  - Say which browsers that works in.
- **Voices:**
  - must cover English, Urdu and Arabic at least, and as many other languages as the provider offers. For each option, say which languages it really supports and how natural they sound;
  - list the real options, free first, with cost and quality:
    - HyperFrames/Kokoro on-device TTS;
    - HeyGen (free tier minutes);
    - ElevenLabs or similar with an API key;
    - uploaded recordings.
  - Keys stay on the server, never in the browser.
- **Sounds:** use the bundled HyperFrames library (`media-use/audio/assets/sfx`) or CC0 sounds only. Keep a credits file for anything CC BY.
- **Users and storage:**
  - sign-in for the team (suggest the simplest safe option: Google sign-in, magic-link email, or invite codes);
  - per-user and shared projects, with uploads in object storage.
  - A project is saved as JSON (template + scene options), not as edited HTML, so templates can improve later and old videos still open.
- **Hosting:** the dashboard on its own Vercel project or similar. Tell me the monthly cost at our size (3 to 10 users, about 50 videos a month).

## How I want you to work

1. **Read first.** Read the promo-video project and the two skills. Then send me ONE message with your questions: hosting and render choice, sign-in, voice provider, budget, and anything else only I can decide. Each needs a recommended option.
2. **Plan.** After I answer, write `PLAN.md`: the screens (a simple wireframe per screen), the project JSON format, the template system, the render flow and the milestones.
   - **M1:** the question wizard end to end, local only: link in, 7 questions, MP4 out, for the "Bold words on the beat" style.
   - **M2:** the full editor + live preview, opened from the wizard's result.
   - **M3:** sounds, voices and music; the other 3 templates; Check my video.
   - **M4:** sign-in, library, sharing, hosting.
3. **Build and test each milestone before the next.**
   - Test in the browser yourself (screenshots of each screen).
   - Render a real test MP4 from the dashboard.
   - Pull frames from it and look at them.
   - Send me the MP4.
4. **Keep it simple for non-technical users.** Plain labels, no jargon, sensible defaults, so a user can make a good video in under 5 minutes by only typing their words.
5. **Don't touch `engage-vercel`.** Don't deploy, push, buy anything or create accounts without asking me first.

## Done means

- My boss can open the dashboard and give it any mix of a link, a few sentences, a PDF and some images. Then he answers the 7 questions by tapping buttons, and get an MP4 that looks as good as `engage-assistant-9x16.mp4`, without typing anything else and without help.
- He can choose an Urdu voiceover with English captions. Approve the script the app wrote, and the video comes out with the voice, captions and words in sync, and the Urdu script shown correctly.
- He can pick an upbeat track from the music library, and the cuts land on its beat and the music dips under the voice.
- He can also open the editor, type his own 5 lines, upload his logo, turn on clicks and a voiceover, and download the new MP4.
