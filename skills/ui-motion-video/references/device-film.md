# 3D device film

One absolute timeline drives everything: `window.draw(t)` rebuilds the frame from `t` alone, so frames render in any order and any still can be reviewed without playing the video. Only `scene.ts` changes. Its API is in [api.md](api.md): read both files in the same command and leave the engine closed.

## Steps

Follow them in order. Each one is a single command, and the whole film usually needs one or two rounds of stills.

1. **Create it** from the project, with the user's permission (see SKILL.md), and read the example. `<skill>` is the folder of this skill:

   ```sh
   sh <skill>/scripts/setup.sh app film && cat film/scene.ts
   ```

   `app`: phone, tap, detail of the result, closing. `web`: the same film with a browser window and a click. `both`: phone where something is created and browser window where it arrives. `suite`: laptop that opens, browser in layers, and laptop with phone, 17 seconds, with `dashboard.ts` as the interface. `photo`: phone, rear lens, full-bleed photo, and cover, with `media/before.jpg` and `after.jpg` to replace.
2. **Write `scene.ts`** in one go: the colors, fonts, `areas`, and `drawUI` of the product, then the shots and the type. Nothing of the example's look stays: use the font and accent of the brief for titles too.  Keep the structure of the example: one `drawUI(since)` where every change comes from the same instant, `areas` shared by drawing and camera, `device.frame` for each pose.
3. **Look at stills** at the start, the action, the middle of each transition, and the end. It writes one sheet with all of them, labelled with their time. Open only that image:

   ```sh
   cd film && ./motion render-device reel tmp/a- 0.3 1.2 1.6 2.2 3.2 4.6 5.3 6.4 7.5   # tmp/a-sheet.jpg
   ```

   Check the list in [Before the full render](#before-the-full-render), fix everything at once, and repeat with the times that changed.
4. **Render** each format. Run it in the foreground with a time limit of 10 minutes: 8 seconds of film take one to two minutes on an integrated graphics card. It prints the time left and ends with the review, so there is no need to run `review` again. If your tools force it into the background, wait for the process to end, never for a fixed time.

   ```sh
   ./motion render-device reel reel.mp4   # 1080 × 1920, 30 fps. `wide` is 1920 × 1080
   ```
5. **Add sound** if the brief asks for it, with `./motion sound` ([sound.md](sound.md)). Then open the contact sheet and deliver.

More about the tools:

- `./motion NAME` runs any script of the skill inside the production folder, so paths are relative to it, `./motion bun add PACKAGE` adds a dependency, and `./motion serve` opens the timeline in a browser to scrub it (`index.html?f=reel` is vertical).
- **Interface:** draw it on the `ui` canvas at three times the size of a phone in points, or twice the size of a desktop page, three times if a shot gets close to it. Use real screenshots where the result depends on native code. Never present sample figures as real.
- **Fonts:** `./motion bun add @fontsource/NAME`. The files are `node_modules/@fontsource/NAME/files/NAME-latin-WEIGHT-normal.woff2` or `-italic`. Instrument Serif and Inter come installed.
- **Drafts:** `DRAFT=1` renders at half resolution with fewer motion blur passes, to judge rhythm or music. `FROM` and `TO`, in frames, render one section. Skip the draft in short films: the stills are enough. Never deliver a draft.
- **Interrupted render:** run the same command again and it continues from the last finished block of 60 frames, kept in `reel.mp4.parts`. It starts over when a loaded file, the options, Chromium, or the graphics card changed. Delete that folder to discard the render.
- **Graphics:** the script measures how many pages to render in parallel, and repeats the frames lost if the graphics card resets. Render one video at a time. Without a graphics card it uses the processor and takes several seconds per frame. `PAGES`, `GL` (Chromium's graphics flags), and `CHROME` (another browser) override its choices.
- **Downloads** go to `~/.local/share/ui-motion-video` and the Playwright cache (`~/.cache/ms-playwright`, or `~/Library/Caches/ms-playwright` on macOS). If Chromium lacks system libraries, the setup prints the command that installs them. It needs an administrator, so let the user run it.

## Structure that works

1. **Open inside the action.** Start in a macro of the control while something already moves, then pull back until the whole device and the hook line are visible.
2. **Alternate scales.** Follow a device shot with full-bleed photos, and a wide shot with a macro. Never keep the device at one size for more than four beats.
3. **Turn numbers and features into images.** Fill a numeral with photos and fly through one of its strokes. Enter the rear lens to reach the next shot. Wrap the phone in a film strip that develops, then lay the frames out as a contact sheet.
4. **Show cause and effect.** Move the control and the picture with the same value. On full-bleed results, begin with the original and wipe to the result.
5. **Speed up.** Two beats each for the first items of a series, one beat for the last ones.
6. **Close quietly** with the icon, name, promise, and where to get it, on the same wall or a plain background. A cut from a dark shot to a light one is a flash: fade or wipe instead.

Use two to five words per shot: a roman line paired with an italic or accent line, drawn with `headline`. It sizes and places the type in both formats, and `device.frame` leaves that room free.

In a short film of one action these are the minimum, and the example already does them:

- The tap happens while the control is large. The camera pulls back right after the tap, and the figures change while it does, so the viewer sees the old state and the new one.
- `fill` stays at 1 or more. A smaller device leaves the frame empty and the interface unreadable on a phone.
- Another shot gets close to the result, with its panel lifted.
- Every shot has its own title, and nothing stays still or without a title for more than a second and a half.

## Devices

| Factory | Use it for |
| --- | --- |
| `createPhone` | Mobile apps and responsive sites |
| `createLaptop` | Web apps and SaaS in context |
| `createBrowser` | Landing pages and shots about the interface alone |

- **Laptop lid:** to open the lid while the base stays still, add `112 - angle` to the pitch of the pose, as `opening` does in the `suite` example.
- **Layers:** lift three to five cards off the page with `panel`, one after another.
- **Several devices:** drive every screen with the same value so they change together. To pass something from one to the other, start from `both`. Bring the smaller device forward with `group.position.z`.
- **Desktop pages:** the full page is hard to read beside a title, and more so in 9:16. Show it whole briefly, and frame the area that matters, without the sidebar, in the other shots.

## Movement with weight

- **Keys:** interpolation keeps the camera moving through the keys, so put them where the shot should arrive, not where it should stop. Take every pose from `device.frame(area, { fill, turn })`, which fits the control or the whole device beside the title, and change only the turn between keys.
- **Cuts:** shots start and end in motion, so a cut keeps the energy. Pass `{ rest: 'end' }` when the next shot continues from the same pose, `{ rest: 'start' }` in that next shot, and `{ rest: 'both' }` for a calm moment.
- **Rotation** arrives 0.2 beats after the position, as in a heavy object. Change it with `lag`, or use 0 when the angle must match an exact instant.
- **Touch and click:** show them with `touch()` or `pointer()` on the interface, and press the control at the same instant. Do not model fingers or hands: they look like plastic.
- **Floating:** pass a different `seed` to `createStage` in each video so they do not all sway alike. Lower `float` for a sober tone, and use 0 in shots with small text.
- **Bounce:** `spring` is for light things that react: a card that lifts, a button, a badge. Never use it on the camera or the whole device. Keep `bounce` at 0.12 or less.
- **Type:** choose one `entrance` for the whole video according to the brand, and save a second one for the key moment or the closing.
- **Motion blur:** fast shots use up to `samples` passes and slow ones fewer. If fast spins show separate copies of an edge, shorten `shutter` before raising `samples`.

## Light and shine

A film where everything shines looks artificial. Decide what deserves the light in each shot.

- **One shiny thing per shot:** a metal edge, a reflection crossing the glass, or a lit logo. If two compete, dim one. The screen is the brightest surface, so keep the rest darker.
- **Effects with a reason:** mirror floors, lens flares, and glows only when they tell something, such as a headlight turning on. Show each once and briefly, never as the background of the whole video.
- **Reflections on the screen** may cross while the device turns, but the interface must be clean when the viewer has to read it. The second argument of `glassMaterial` sets their strength.
- **Materials:** on any object you model, vary the polish with `worn(material, from, to)`. Keep the difference under 0.07 on metal, or it looks dirty, and roughness at 0.25 or more unless it really is a mirror. Assign `envMap` to a glass material: Three.js ignores `envMapIntensity` when the environment comes from the scene, and the reflections wash out the screen. No film grain unless the brief asks for it.
- **Wall and shadow:** devices stand in front of a dimly lit wall and cast a real shadow on it. Set `wall` in `createStage` to a dark tone of the brand, and the strength with `shadow`. On `wall: '#000'` the shadow cannot be seen and the device floats. `shade()` fades to the dark edge of that wall.

## Before the full render

Look at the sheet at a small size and answer each question for every format:

- Does the first frame already show the product and something moving?
- Is every word readable, inside the frame, and clear of the device, the finger, and the interface behind it?
- Is the control that causes the change visible when it is pressed, and the result large enough to read on a phone?
- Do the numbers, badges, and rows show the old state before the action and the same new one in every shot after it?
- Do the interface texts fit inside their cards, with even margins?
- Is any frame empty, or does an exposed edge or reflection catch the eye first?
