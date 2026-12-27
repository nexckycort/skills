# Projected interface

One HTML interface fills the frame in perspective. The example (`assets/ig.html`, `scripts/render.ts`) recreates the Granea Instagram story teaser.

## Plan

Identify the result that will spark curiosity, the action that produces it, and where the video will appear.

- **Unbranded teaser (default):** vertical 1080 × 1920 at 30 fps, about 20 seconds. Leave out the audio track, product name, logo, and download prompt, so the creator can add music in Instagram. For a branded launch, tailor the ending and sound to the brief.
- **Story:** open with the result or a recognizable transformation. Keep the same photo and focal point as you enter the editor. Show the effect of each gesture and give viewers time to read the control and see the result. Compose the last shot so it flows into the first when the video loops.
- **Energy:** eased camera moves, selective close-ups, coordinated crops, a fan of prints, or a mosaic that converges on one image.

## Build the scene

- **Replica:** overlay a native screenshot at the same scale to compare typography, spacing, icons, and control states. Prefer images rendered by the product itself when visual accuracy matters.
- **Layers:** separate the interface, content, and camera. Recreate controls with HTML, CSS, and SVG. Guide attention with `perspective`, `transform-origin`, and rotation. For more complex 3D shots, map rendered layers onto separate planes. Keep text and the active control sharp.
- **Determinism:** implement `window.draw(t)` with absolute time in seconds. Recompute positions, selections, crops, filters, opacity, and visibility on every call. Wait for fonts, images, and nested scenes before returning each frame. No dependencies on previous frames, wall-clock time, or unseeded randomness.
- **Cursor:** animate it in interface coordinates, before projection. For tactile audio, use the same virtual clock to trigger a tick each time the cursor crosses a dial mark.

## Projection

The first pass captures the 2D interface as a PNG at `t = frameIndex / 30`. The second maps it onto a Three.js plane as an sRGB texture, projects it through a perspective camera, and varies blur with distance from the focal plane. Disable the example's CSS rotations when Three.js controls all perspective.

- **Shots:** plan the timing, gesture, focal point, visible result, and transition of each.
- **Camera:** from the production folder, run `sh <skill>/scripts/run.sh serve` and open `http://127.0.0.1:8765/studio.html`. Load a preview PNG and adjust pitch, yaw, roll, zoom, focus, and aperture on the still frame. The studio does not save: copy the values into `camera.ts` in chronological order (`[seconds, pitch, yaw, roll, zoom, focus, aperture]`) and check the interpolated frames. Stop the server when finished.
- **Format:** match the plane's aspect ratio to the viewport. To change format, update `render.ts`, `studio.html`, the shader resolution, and the scene dimensions together. Check rotated shots for exposed edges. Set aperture to zero for front-facing shots with small text.
- **Pixel comparison:** `SAVE_UI=1` saves the PNG before projection. Match framing, pixel density, photo, and control state with a native screenshot, disable camera transforms in the scene, and run `magick compare -metric RMSE native.png replica.png diff.png`. Exit code 1 means differences: inspect the difference image by region, adjust, and repeat. Only claim pixel accuracy when a comparable reference supports it.

## Render

Run from the Granea project root, so the production folder resolves relative paths to photos and fonts (Inter comes from the dependencies in `apps/mobile`). For another product, replace the assets and interface. The timeline in `ig.html` takes shots from `ig-editor.html` (camera and adjustments) and `stage.html` (preset editor).

```sh
skill=.agents/skills/ui-motion-video
sh "$skill/scripts/setup.sh"   # once, with the user's permission
out=$(mktemp -d ./teaser-XXXXXX)
cp "$skill"/assets/*.* "$out/"
echo '{"private":true}' > "$out/package.json"
(cd "$out" && sh "../$skill/scripts/run.sh" bun add three@0.187.0)
SAVE_UI=1 sh "$skill/scripts/run.sh" render "$out/ig.html" "$out/preview.mp4" 20 0.5 3 7 12 15 17 19.9
sh "$skill/scripts/run.sh" render "$out/ig.html" "$out/story.mp4" 20
sh "$skill/scripts/run.sh" review "$out/story.mp4"
```

The arguments are scene, output, seconds, and optional timestamps, which produce preview images only. The output must not exist yet. The full render is a silent MP4: if the brief calls for audio, mix it afterward. The renderer drives Chromium through `Bun.WebView` (Bun 1.5 or later). Set `CHROME` to use another Chromium executable.
