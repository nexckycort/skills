# Cover

Compose the cover as its own picture. A frame from the video with type over it looks flat in a feed.

- **Idea:** let the subject break out of the phone. The photo sits in the interface, and a cutout of the person continues past the edges of the device with the same perspective. An object in front, such as a film strip, adds depth and hides where the cutout ends.
- **Contrast:** keep the mood of the video. On a dark background, put a colored glow behind the phone so its black edges and the object in front stay visible, and use the brand accent for the key words. For Granea, use dark tones: the light cream version was rejected.
- **Safe area:** at 1080 × 1920 the profile grid keeps the central 1080 × 1440, from y=240 to y=1680. Fit the title, face, and gesture inside it, then check the crop at 250 px wide.
- **Photo:** choose one where the whole subject is in frame, with the head and elbows uncut. Remove brands from objects.

From a `photo` production (see step 1 in [device-film.md](device-film.md)):

```sh
./motion bun add onnxruntime-node
./motion cutout media/after.jpg media/person.png
COVER=1 ./motion render-device reel cover.png
```

The first cutout downloads a 214 MB model to `~/.cache/ui-motion-video`, or to `MODEL_DIR`. Rotate the photo upright before cutting it out. Inspect hair and edges at 200%. Covers always render at full quality and ignore `DRAFT`.

`window.cover` in `scene.ts` draws the background and title on `g`, poses the device, and returns the frame as a PNG data URL. It does not call `render3D`:

```ts
const person = cutout(phone, image, { x, y, width, clip }) // ui canvas pixels. Returns a group that follows the phone's pose
stack([
  { show: [phone.group], shadow: { x: 30, y: 50, blur: 45, strength: 0.42 } }, // frame pixels, strength 0 to 1
  { show: [person], shadow: { x: 10, y: 26, blur: 22, strength: 0.5 } },
])
```

`stack` paints the layers from back to front, each with its shadow. Give `cutout` the same x, y, and width that `drawUI` uses for the photo, so the picture on the screen and the cutout line up. `clip` is the y where the person ends, normally the bottom of the viewfinder. To put an object in front, add it to `scene` and append a layer. Lifted panels also work as a cover, as in the `suite` example.
