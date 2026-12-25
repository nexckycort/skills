# 3D device film

One absolute timeline drives everything. `scene.js` lists shots as `[function, beats]`, and each function receives the beat since its start. `window.draw(t)` rebuilds the frame from `t` alone, so frames can render in any order and any still can be reviewed without playing the video.

## Structure that works

These come from the Granea launch film (57 s, 95 beats at 100 BPM):

1. **Open inside the action.** Start in a macro of the control while something is already moving, then pull back until the whole phone and the hook line are visible.
2. **Alternate scales.** Follow a phone shot with full-bleed photos, and a wide phone with a macro. Do not leave the phone at the same size for more than four beats.
3. **Turn numbers and features into images.** Fill a numeral with photos and fly through one of its strokes. Enter the rear lens to reach the next shot. Wrap the phone in a film strip that develops, then lay the frames out as a contact sheet.
4. **Show cause and effect.** Move the control and the picture with the same value. On full-bleed looks, begin with the original photo and wipe to the result.
5. **Speed up.** Show the first looks for two beats each and the last ones for one beat.
6. **Close quietly** on a plain background with the icon, name, promise, and where to get it.

Use two to five words per shot. Pair a roman line with a larger italic accent line. Keep type and phone on opposite sides in 16:9. In 9:16 put type above the phone and call `shade()` so whatever passes behind fades to black.

## Build

From the project root:

```sh
skill=.agents/skills/ui-motion-video
out=$(mktemp -d ./film-XXXXXX); mkdir "$out/media"
cp "$skill"/assets/device/* "$out/"
echo '{"private":true}' > "$out/package.json"
pnpm --dir "$out" add three@0.187.0 playwright-core@1.66.1
```

Add `title.ttf`, `title-italic.ttf`, `label.ttf`, `before.jpg`, and `after.jpg` to `media`, or edit the lists at the end of `scene.js`. Set `CHROME` to a Chromium executable. Then, from the production folder:

```sh
node ../.agents/skills/ui-motion-video/scripts/render-device.mjs wide still- 0.5 2.4 5   # stills only
node ../.agents/skills/ui-motion-video/scripts/render-device.mjs wide wide.mp4
node ../.agents/skills/ui-motion-video/scripts/render-device.mjs reel reel.mp4
```

The renderer uses the GPU through ANGLE and prints which one it found. Set `GL="--use-angle=swiftshader"` where there is none. `PAGES` sets how many pages render in parallel.

- **Interface:** draw it on the `ui` canvas at three times the product's size in points. Take sizes, colors, icons, and strings from the product code. Use real screenshots where the result depends on native code.
- **Poses:** each `setPhone` key is `[time, point on the phone, place in the frame, scale, [pitch, yaw, roll]]`. Anchor macros to the control with `uv(x, y)`. Interpolation keeps the camera moving through the keys, so put them where the shot should arrive, not where it should stop.
- **Motion blur:** each frame averages 28 renders. If fast spins show separate copies of an edge, shorten `shutter` before raising `samples`.
- **Glass:** Three.js ignores `envMapIntensity` when the environment comes from the scene. Assign `envMap` to the material, or its reflections will wash out the screen.

## Photos

Use authorized photos with at least 2000 px on the long side. Save the author and link of each one in a credits file. Avoid visible brands, ads, and album covers. Crop 16:9 and 9:16 separately around the subject and check both.

For Granea, develop photos with the app's own shaders instead of imitating them with CSS filters:

```sh
bun .agents/skills/ui-motion-video/scripts/granea-looks.mjs photo.jpg out.jpg '{"camera":"silver","crop":"16:9"}'
```

To animate a slider, render the value in steps, such as every 4 points, and blend the two nearest images.

## Music and sound

Choose the music before fixing the timeline. `scripts/beats.py` prints the tempo, first beat, and energy per bar. Set the beat length from it, start the track so that its fullest section enters on the key shot, and cut on a beat to reach its ending. Check the license and hand over the required credit.

Synthesize shutters, wheel ticks, and sweeps at the same beats as the gestures. Lower the music under them with `sidechaincompress` and normalize to -14 LUFS with peaks at or below -1 dBTP. Also deliver a silent copy.

## Cover

Compose the cover as its own picture. A frame from the video with type over it looks flat in a feed.

- **Idea:** let the subject break out of the phone. The photo sits in the interface, and a cutout of the person continues past the edges of the device with the same perspective. An object in front, such as a film strip, adds depth and hides where the cutout ends.
- **Contrast:** keep the mood of the video. On a dark background, put a colored glow behind the phone so its black edges and the film strip stay visible, and use the brand accent for the key words. For Granea, use dark tones: the light cream version was rejected.
- **Safe area:** at 1080 × 1920 the profile grid keeps the central 1080 × 1440, from y=240 to y=1680. Fit the title, face, and gesture inside it, then check the crop at 250 px wide.
- **Photo:** choose one where the whole subject is in frame, with the head and elbows uncut. Remove brands from objects.

Set the pose and layers in `window.cover` of `scene.js`. Render the background and title as `cover/fondo.png` at 1080 × 1920. Then, from the production folder:

```sh
s=../.agents/skills/ui-motion-video/scripts
mkdir -p cover && COVER=1 node $s/render-device.mjs reel cover/
python3 $s/cover.py cutout media/after.jpg cover/person.png
python3 $s/cover.py compose cover cover/person.png cover.png '{"photo":[-322,-119,1035],"clip":508}'
```

`photo` is the picture's x, y, and width in interface points. Draw it at the same place inside the screen. `clip` is the y where the person ends, normally the bottom of the viewfinder. Install `opencv-python-headless`, `numpy`, and `rembg[cpu]` in a virtual environment. The first cutout downloads a 214 MB model to `U2NET_HOME`. Inspect hair and edges at 200%.

## Review

Render a contact sheet of stills for each format before the full render, with frames from the middle of every transition. Look for type over the phone, exposed edges, reflections that hide the screen, and subjects cut by the crop. Then run `scripts/review.py` on the final files. Cuts in a fast montage are not flashes, but keep full-frame changes under about three per second.
