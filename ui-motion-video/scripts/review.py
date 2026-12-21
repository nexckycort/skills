"""Inspect a product video and flag isolated changes in mean brightness."""
import json
import subprocess
import sys
from pathlib import Path

video = Path(sys.argv[1]).resolve()
sheet = video.with_suffix(".contact.jpg")
info = json.loads(subprocess.check_output([
    "ffprobe", "-v", "error", "-show_entries",
    "stream=codec_name,codec_type,width,height,avg_frame_rate,nb_frames,duration:format=duration",
    "-of", "json", video
]))
print(json.dumps(info, indent=2))
duration = float(info["format"]["duration"])
command = ["ffmpeg", "-v", "error", "-nostdin", "-i", video]
with subprocess.Popen(command + ["-vf", "scale=54:96,format=gray", "-fps_mode", "passthrough",
                                 "-f", "rawvideo", "-"], stdout=subprocess.PIPE) as proc:
    levels = [sum(frame)/len(frame) for frame in iter(lambda: proc.stdout.read(54*96), b"")]
if proc.returncode or not levels:
    raise SystemExit("Decode failed")
spikes = [i for i in range(1, len(levels)-1)
          if abs(levels[i]-levels[i-1]) > 10 and abs(levels[i]-levels[i+1]) > 10
          and (levels[i]-levels[i-1])*(levels[i]-levels[i+1]) > 0]
print("Frames", len(levels), "Isolated brightness changes (zero-based frames)", spikes)
subprocess.run(command + ["-n", "-vf", f"fps=20/{duration},scale=180:-2,tile=5x4",
                          "-frames:v", "1", str(sheet)], check=True)
print(sheet)
