# GymGrog

Live: https://abrums-star.github.io/GymGrog/ (add it to your phone home screen; it works offline).

A tiny, offline-first gym companion built for one person: lose weight, train the back, fit the gym around surfing.

- **Program**: three rotating sessions built around the lifts the user likes (A: legs + core, B: push + arm circuit, C: pull + arm circuit) plus full-body, upper-body and a short "surfed today" session. No calendar. The app always shows the next session up; you do it whenever you get to the gym.
- **Phases**: 4-week blocks cycle Build (12–15 reps, 60 s rest, 15 min steady cardio) → Strength (8–10, 120 s, 10 min) → Power (6–8, 120 s, a pop-up power exercise, 8 min of intervals). Every session opens with a mobility round and rotator-cuff work. Suggestions adjust the weight when the rep range changes phase. See `research/02-structured-program.md`.
- **More sessions**: Full body, Legs only, Upper body and Back & core are available any day from "Other session". By default they are one-offs that do not move the queue; tick them in Settings › Rotation to make them part of the cycle.
- **Variation**: movement patterns are fixed, the exercise inside each pattern rotates every 4-week block from the pool of exercises you have rated like / ok. Parked ("unknown") and "never" exercises stay out.
- **In session**: suggested weight from your last performance (progression when you hit the top of the rep range), set logging, coaching cues and an annotated drawing (start and end position, arrows, the cues that matter) per exercise, tap to enlarge.
- **Rest timer**: starts after every set and tells you what is next. Silent on purpose: vibration while the app is on screen, plus a silent system notification so the phone still shows something when you are in another app (allow notifications once from Settings; on iPhone add the app to the home screen first).
- **Not this one**: ⇄ swaps an exercise for today, ✕ drops it from your program for good and puts another exercise for the same muscles in its place. Banned exercises can be brought back from the exercise library.
- **Tracking**: rolling 14-day session count against a minimum and a goal, surf days, body weight trend with a chart, full history.
- **Background alerts**: iPhone freezes a web app the moment you switch to Instagram, so the in-page timer cannot alert you there. A tiny server (`push-server/`, one Cloudflare Worker file) is told when the rest ends and sends a silent Web Push at that moment; the service worker shows it as the same notification. The timer never waits for the server: offline, or if the server is down, everything still works as before while the app is on screen. Needs the app installed on the home screen.
- **Data**: everything lives in your browser's localStorage. Export and import JSON from Settings. No account; the only server is the optional push scheduler above, which stores nothing but the pending alert.

## Run it

Any static file server works. For example:

```bash
python3 -m http.server 8787
```

then open http://localhost:8787 on your computer. To use it on your phone at the gym, host the folder on GitHub Pages (or any static host) and "Add to Home Screen" from Safari/Chrome; the service worker keeps it working offline.

Research behind the program: `research/01-training-best-practices.md`.

Exercise drawings in `img/` are generated: edit the poses and cues in `tools/draw.mjs`, run `node tools/draw.mjs`, check `tools/sheet.html` on the preview server.

## Push server (background "rest over" alerts)

`push-server/worker.js` is a dependency-free Cloudflare Worker. `POST /schedule { subscription, at, label, seq }` arms one Durable Object alarm per device that sends a silent push at `at`; `POST /cancel { endpoint, seq }` disarms it (Skip / OK). Free tier is plenty: a handful of requests per session.

```bash
cd push-server && npm install
npm run keys                     # once: prints VAPID_PUBLIC_KEY and VAPID_PRIVATE_JWK
# put the public key in wrangler.toml and in app.js (PUSH.vapid)
npx wrangler login
npx wrangler secret put VAPID_PRIVATE_JWK
npm run deploy                   # prints the workers.dev URL -> app.js PUSH.endpoint
npm test                         # encrypt/decrypt + VAPID round trip, no account needed
```
