# Music and sound

Renders are silent. `sound` synthesizes the effects, mixes them with the music, brings the result to -14 LUFS, and reviews it. The silent video stays as the silent copy:

```sh
./motion sound reel.mp4 final.mp4 whoosh@0.4:0.5 tap@1.6 pop@2.1:0.6 chime@6.1
./motion sound reel.mp4 final.mp4 tap@1.6 song.mp3@12.5   # the music starts at its second 12.5 and drops under the effects
```

Each cue is `effect@second[:volume[:duration]]`, with the second taken from `scene.ts` (start of the shot + instant in it). `whoosh` and `rise` are loudest at that second, so place them in the middle of the camera move. The others start at it.

| Effect | Use it for |
| --- | --- |
| `tap`, `tick`, `pop` | Touch, step of a wheel or counter, something that appears |
| `whoosh`, `rise` | Camera move, build-up to a cut |
| `chime`, `thud` | Success or closing, something heavy that lands |
| `scratch`, `shutter` | Marker or pencil (give it the duration of the stroke), camera |

Three to six effects are enough for 8 seconds: only what the viewer sees happen. Keep touches at volume 1 and camera moves near 0.5. Review may not see a small touch in the picture. That warning is fine if the time matches `scene.ts`.

With music, choose it before fixing the timeline. `./motion beats song.mp3 [approximate bpm]` prints the tempo, the first beat, and the volume and attacks of each bar. Set the beat length from it, start the track so that its fullest section enters on the key shot, and cut on a beat. Check the license and hand over the required credit.
