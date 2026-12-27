# Scene API

Enough to write `scene.ts` without opening the engine. Read the example `scene.ts` that the setup copied, since you will edit it. Open `engine.ts`, `motion.ts`, or a model only to change how they work.

## Units

- **Frame:** `W × H` is 1920 × 1080 (`wide`) or 1080 × 1920 (`reel`, page opened with `?f=reel`). `X`, `Y` is its center. Type sizes and `words` positions are frame pixels.
- **Scene:** origin at the center of the frame, x to the right, y up. The frame measures `VW × VH`: 4.89 × 2.75 wide, 1.86 × 3.3 reel.
- **Device:** at scale 1 the phone screen is 0.94 scene units wide, the laptop screen 2.2, and the browser page 2.4. Height follows the proportions of the `ui` canvas. `[0, 0]` is the center of the phone, of the laptop screen, and of the browser window.
- **Interface:** draw it in points and pass the pixels per point as the third argument of `add`. `frame`, `panel`, and `uv` then take points too. `device.uv(x, y)` turns a point of the interface into a point of the device.
- **Angles:** degrees. Yaw 180 shows the back.
- **Time:** `timeline` hands each shot the beats since it began. `render3D` and `words` take seconds. Pose keys use whatever unit the `time` given to `pose` has: the `app` and `web` examples pass seconds, and the others beats.

## Stage

```ts
const { g, W, H, X, Y, VW, VH, scene, camera, add, only, render3D, headline, words, shade, cutout, stack } = createStage({
  canvas,          // receives the finished frame
  wide,            // boolean
  shutter: 0.42 / 30, // seconds. Longer leaves more trail
  samples: 28,     // passes per frame in fast shots. Slow ones use 12
  float: 1,        // sway of every shot: ±1.2° pitch, ±1.8° yaw, ±0.6° roll. 0 turns it off
  seed: 0,         // changes the pace and phase of the sway
  wall: '#3d3a37', // color of the lit wall. Light tones are darkened
  shadow: 0.85,    // strength of the shadow on the wall, 0 to 1
})
```

- `g`: 2D context of the frame. Draw full-bleed photos and backgrounds on it.
- `add(factory, ui, scale = 1)`: puts a device on the stage and returns it. A stage can hold several, and two can share a canvas.
- `only(...devices)`: shows just these devices. Call it at the start of each shot when the stage has more than one.
- `render3D(set, seconds)`: draws the 3D frame over the whole of `g`, wall included. It calls `set(time)` once per sample across the shutter, so pose devices, open lids, and lift panels inside `set`. Draw type afterwards.
- `headline(lines, seconds, end = Infinity, { entrance = 'mask', center = false })`: the title of a shot. It chooses the size and the place, clear of `device.frame`, and darkens what passes behind it. Lines are `{ text, font, color, at, scale = 1 }`: `scale` changes one line against the others. `center` is for the closing. Use it instead of `words` unless the brief asks for another layout.
- `words(lines, seconds, end = Infinity, place = { x: X, y: Y })`: type of any size anywhere. See Type.
- `shade(amount)`: fades the side of the title (top in reel, left in wide) to the dark edge of the wall, 0 to 1. `headline` already does it when a device passes behind.
- `cutout`, `stack`: cover only, see [cover.md](cover.md).

`timeline(g, secondsPerBeat, [[shot, beats], …])` sets `window.duration` and `window.draw`. Each frame it paints black and calls the current `shot(beat)`. A shot may call an earlier one to keep it under a transition. The page must also set `window.ready`, a promise that resolves once fonts and images are loaded.

## Devices

| Factory | Extras |
| --- | --- |
| `createPhone` | `lens` (from `phone.ts`): point of the rear camera, to fly into at yaw 180 |
| `createLaptop` | `open(angle)`: 0 is closed, 110 is in use. The screen is the origin and the base turns around the hinge |
| `createBrowser({ address, title = address, dark = true, font })` | `drawBar(c, x, y, w, h, options)` draws the same toolbar on any canvas |

Every device has `group` (a `THREE.Group`, to nudge after `pose`), `uv`, and:

```ts
device.frame(area, { at = 'beside', fill = 1, margin = 0, turn = [0, 0, 0] }) // → [point, place, scale, turn], to spread in a key
```

`frame` fits an area of the interface, `{ x, y, width, height }` in points, or the whole device with `null`. `beside` leaves room for the title: on the left in wide, above in reel. `center` uses the whole frame: take it for a browser or laptop in reel when the shot has no title. `fill` is the part of that room it takes, up to about 1.05 with the device whole. Use a `margin` of 20 to 40 points around a control. Turns of up to 25° still fit.

```ts
device.pose(keys, time, { rest, lag = 0.2, float })
// key: [time, point on the device, place in the scene, scale, [pitch, yaw, roll]]
phone.pose([[0, ...phone.frame(button, { turn: [-14, -22, 5] })], [1.5, ...phone.frame(null, { turn: [0, 8, 0] })]], seconds)
```

The point lands on the place. Before the first key the motion comes from outside, and after the last one it drifts up to 15% of the last move and dies out. `rest`: `'start' | 'end' | 'both'` stops it there. `lag` delays the rotation, in the unit of the keys. `float` overrides the stage value for this shot.

```ts
const card = device.panel({ x, y, width, height, radius }, under) // points. `under` is the page color that fills the hole
card.lift(0.16)                                                    // scene units, inside render3D
```

Panels go back down at the start of every frame, so a shot never inherits the cards of another.

## Type and motion (`motion.ts`)

```ts
words([{ text, size, font, color = '#FAF3E6', at = 0 }], seconds, end, { x, y, align = 'center', entrance = 'rise', leading = 0.98 })
```

`words` comes from `createStage`, not from `motion.ts`. Words enter one by one from second 0, each line after its own `at` seconds, and leave at `end`, all in seconds counted from the `seconds` you pass: with `seconds - 0.5`, an `end` of 2 is second 2.5 of the shot. `y` is the middle of the block, and `leading` the distance between lines in parts of their size. `align` is `'center' | 'left'`. `entrance`: `rise` comes up out of focus, `mask` slides from behind an edge, `punch` lands on a beat, and `track` closes the letter spacing of the whole line.

For the interface, in the units of `c` (points after `setTransform(scale, …)`):

- `box(c, x, y, w, h, radius, fill)`, `text(c, value, x, y, font, color, align = 'left')` (also `'center'`, `'right'`) with `y` on the baseline and `font` as in CSS (`'17px Label'`).
- `paragraph(c, value, x, y, width, leading, font, color)`: wraps the text and returns the next baseline.
- `statusBar(c, width, ink, font, time = '9:41')`: takes the first 47 points.
- `touch(c, x, y, since, hold = 0)` and `pointer(c, x, y, since)`: finger that lands and mouse that clicks at second 0, with a ring. To drag, keep the finger down `hold` seconds. Move both with `x`, `y`. Draw them last.

For motion:

- `io(x)` eases in and out, and `out(x)` starts fast and ends soft. Both clamp `x` to 0…1.
- `spring(time, peak = 0.3, bounce = 0.08)`: 0 to 1 with a bounce that dies out. It overshoots to `1 + bounce` when `time` equals `peak`, in the same unit.
- `clamp(x, min = 0, max = 1)`, `mix(a, b, t)`.
- `cover(c, image, x, y, w, h, zoom = 1, fx = 0.5, fy = 0.5)`: draws the image cropped to fill the rectangle. `fx`, `fy` choose the point that stays.
- `await fonts({ Name: url })`, `await picture(url)`, `await pictures({ name: url })`.

## Modeling (`shapes.ts`)

For props and new devices: `rounded(w, h, r)` shape, `flat(w, h, r)` plate, `slab(w, h, r, depth, bevel)`, `mesh(parent, geometry, material, x, y, z)`, `canvasTexture(canvas)`, `worn(material, from, to, seed = 1)`, `glassMaterial(environment, intensity = 0.13)`. A device factory is `(ui, environment) => { group, metals, texture, uv, screenDepth }`. Copy `phone.ts`.
