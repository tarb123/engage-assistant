# Engagement Assistant: 9:16 promo ("Bold words on the beat")

GOAL:    A stranger scrolling Reels understands the two jobs (comments on the right people's posts, and posts that go out by themselves) and opens engage-assistant-tarb.vercel.app.
OUTPUT:  HyperFrames, 1080 x 1920, 30 fps
TIME:    30 s x 30 fps = 900 frames. Implied 120 BPM: 1 beat = 0.5 s = 15 frames, 1 bar = 2 s. The user adds music later, so hits land on the half-second grid.
LOOK:    Poster colour blocks taken from the brand.
         Grounds: logo blue #1a4fbf (measured from icon-512.png), app teal #0f766e, deep teal #115e59, app white #f5f6f8.
         Ink: #ffffff on colour, #161a18 on white. Accent: mint #5eead4 on colour, teal #0f766e on white. One word a line, at most.
         Display: Archivo Black, 104-200 px, -0.02 to -0.03 em, sentence case. UI: Inter 400/700/900, 28-40 px.
         Medium: the app's own UI (white cards with 28 px radius and the pills, chips and teal buttons from guide.html), rebuilt at about 1.7x.
         Shadow: 0 30px 60px rgba(0,0,0,.18). No grain, no glow.
OBJECTS: the app icon (real PNG); the role and country pills; the Find matches button; the Sara Ali match card (the guide's own example data, tagged "Example"); the comments-today meter; Post Studio type pills; Write my post; the post text; a Big words picture; the day pills; the Auto-posting is on chip; a big cursor (72 px).
MOTION:  Enter on expo.out / power4.out. Camera and floods on power2.inOut. Zooms through and exits on power3.in. Words come in with blur 6 to 0 px over 4 frames, half a beat apart. Exits are about 45% shorter than entrances.
SHOTS:   0-3      hook     blue. "Get seen" is on screen at frame 0. Then "by the right people" word by word, "right" in mint. Whip up.
         3-7      pick     white slides up. "Pick who / you want to meet". The cursor taps HR Managers, Founders, Pakistan, UAE, then Find matches. The button zooms through into teal.
         7-12.5   match    teal. 92% counts up and lands at 8.5. It carries into the card's chip and the card builds. "A comment, ready" while the comment types itself. Tap Send.
         12.5-15.5 limit   blue, opening as an iris from the Send button. "Up to / 3 a day". Meter shows 1 of 3 and ticks. "Like a person, not a robot".
         15.5-17.5 flip    colour flood to deep teal. "And / your / own / posts?" on the beats. Whip left.
         17.5-25.5 studio  white slides in. "Post Studio": tap Tips, then Write my post. "Written for you": post lines and a Big words picture. "On your / days": tap Mon, Wed, Fri, then Auto-posting is on. The chip becomes the world.
         25.5-30  end      teal. Icon lands (bass), "Engagement Assistant" wipes in, URL pill pops, "Ready in 2 minutes", hold 2.5 s.
SOUND:   Effects only, because the user adds trending music when posting. Clicks on cursor taps, whooshes on whips and zooms, pops on the 92% landing and the picture, typing under the comment, a notification on Auto-posting, a bass hit on the icon.
BANNED:  dark void, glow or particles, purple or blue gradients, glass, three cards in a row, a title over a screenshot, the logo docked in a corner, everything fading up, titles drifting after they land, invented features or numbers.
QA:      0.0 (thumbnail), 1.4, 4.6, 6.6, 8.6, 10.8, 13.9, 16.6, 18.9, 21.5, 24.1, 27.0, 29.5
