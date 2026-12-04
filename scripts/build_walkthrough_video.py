#!/usr/bin/env python3
"""
Builds the 1920x1080 narrated product walkthrough video (docs/media/walkthrough.mp4),
high-priority hero poster (docs/media/poster.webp), and exact chapter timing manifest
(docs/media/chapters.json) for Noob's Guide to Off-Grid Survival.
"""
import json
import os
import subprocess
import sys
import wave
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from kokoro_onnx import Kokoro

NGOGS_ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
RAW_DIR = os.path.join(NGOGS_ROOT, "exports", "raw_images")
MEDIA_DIR = os.path.join(NGOGS_ROOT, "docs", "media")
EXPORTS_DIR = os.path.join(NGOGS_ROOT, "exports")

KOKORO_MODEL = r"D:\portable_apps\tts\kokoro\kokoro-v1.0.onnx"
KOKORO_VOICES = r"D:\portable_apps\tts\kokoro\voices-v1.0.bin"

W, H = 1920, 1080
FPS = 30
SR = 48000

CHAPTERS = [
    {
        "label": "Ready Offline",
        "image": "hero-station.jpg",
        "text": (
            "When the power grid drops and cell towers go silent, guessing is not an option. "
            "Noob's Guide to Off-Grid Survival puts an entire field library and visual diagnostic "
            "assistant right on your laptop, completely offline."
        ),
    },
    {
        "label": "Snap Photo AI",
        "image": "scene-engine.jpg",
        "text": (
            "Engine won't start? Solar controller faulting? Just drop a photo or snap one with your camera. "
            "Our offline vision engine inspects the image directly on your device, with no Wi-Fi, no cloud, "
            "and no signal required."
        ),
    },
    {
        "label": "Fix & Voice",
        "image": "scene-engine.jpg",
        "text": (
            "In seconds, you get the likely cause, critical safety warnings, required tools, "
            "and numbered repair steps, with a natural hands-free voice guide so you never have to "
            "touch the screen with dirty or gloved hands."
        ),
    },
    {
        "label": "17k Search",
        "image": "scene-foraging.jpg",
        "text": (
            "Need exact numbers? Search across seventeen thousand pages of field manuals, emergency playbooks, "
            "and water or medical calculators in milliseconds, complete with built-in foraging and safety guardrails."
        ),
    },
    {
        "label": "Built Ready",
        "image": "scene-kit.jpg",
        "text": (
            "No subscriptions. No internet. Just verified survival knowledge and visual problem solving "
            "ready whenever you need it. Explore Noob's Guide to Off-Grid Survival today."
        ),
    },
]


def load_font(candidates, size):
    for p in candidates:
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


FONT_BOLD = load_font([r"C:\Windows\Fonts\segoeuib.ttf", r"C:\Windows\Fonts\arialbd.ttf"], 54)
FONT_H2 = load_font([r"C:\Windows\Fonts\segoeuib.ttf", r"C:\Windows\Fonts\arialbd.ttf"], 36)
FONT_BODY = load_font([r"C:\Windows\Fonts\segoeui.ttf", r"C:\Windows\Fonts\arial.ttf"], 28)
FONT_MONO = load_font([r"C:\Windows\Fonts\consolab.ttf", r"C:\Windows\Fonts\lucon.ttf"], 22)
FONT_SMALL = load_font([r"C:\Windows\Fonts\segoeui.ttf", r"C:\Windows\Fonts\arial.ttf"], 21)


def resample_audio(samples, src_sr, dst_sr):
    if src_sr == dst_sr:
        return samples.astype(np.float32)
    n_out = int(round(len(samples) * (dst_sr / src_sr)))
    x_old = np.linspace(0.0, 1.0, len(samples), endpoint=False)
    x_new = np.linspace(0.0, 1.0, n_out, endpoint=False)
    return np.interp(x_new, x_old, samples).astype(np.float32)


def build_audio_track():
    kokoro = Kokoro(KOKORO_MODEL, KOKORO_VOICES)
    chapter_timings = []
    segments = []
    cur_sample = int(0.45 * SR)  # Lead-in 0.45s
    segments.append(np.zeros(cur_sample, dtype=np.float32))

    for ch in CHAPTERS:
        start_sec = cur_sample / SR
        samples, src_sr = kokoro.create(ch["text"], voice="am_michael", speed=1.04, lang="en-us")
        pcm = resample_audio(samples, src_sr, SR)
        pad_after = int(0.65 * SR)
        seg = np.concatenate([pcm, np.zeros(pad_after, dtype=np.float32)])
        segments.append(seg)
        cur_sample += len(seg)
        end_sec = cur_sample / SR
        chapter_timings.append({
            "label": ch["label"],
            "start": round(start_sec, 2),
            "end": round(end_sec, 2),
        })

    # Trailing 0.8s settle
    tail = np.zeros(int(0.8 * SR), dtype=np.float32)
    segments.append(tail)
    voice_mix = np.concatenate(segments)

    # Gentle low-level ambient warm drone (-25 dB under narration)
    total_samples = len(voice_mix)
    t = np.arange(total_samples, dtype=np.float32) / SR
    pad = (
        0.022 * np.sin(2.0 * np.pi * 65.41 * t)
        + 0.015 * np.sin(2.0 * np.pi * 98.00 * t)
        + 0.010 * np.sin(2.0 * np.pi * 130.81 * t)
    )
    fade_len = min(total_samples // 4, int(1.8 * SR))
    env = np.ones(total_samples, dtype=np.float32)
    env[:fade_len] = np.linspace(0.0, 1.0, fade_len)
    env[-fade_len:] = np.linspace(1.0, 0.0, fade_len)

    mix = voice_mix * 0.88 + pad * env
    peak = float(np.max(np.abs(mix)))
    if peak > 0.92:
        mix = mix * (0.92 / peak)

    pcm16 = (np.clip(mix, -1.0, 1.0) * 32767.0).astype(np.int16)
    wav_path = os.path.join(EXPORTS_DIR, "narration_mix.wav")
    with wave.open(wav_path, "wb") as wf:
        wf.setnchannels(1)
        wf.setsampwidth(2)
        wf.setframerate(SR)
        wf.writeframes(pcm16.tobytes())

    total_sec = total_samples / SR
    return wav_path, chapter_timings, total_sec


def load_bg(name):
    im = Image.open(os.path.join(RAW_DIR, name)).convert("RGB")
    # Upscale slightly so Ken Burns zoom stays crisp
    return im.resize((2160, 1215), Image.Resampling.LANCZOS)


def ken_burns(bg, prog, zoom_from=1.0, zoom_to=1.08, pan_x=0.0, pan_y=0.0):
    bw, bh = bg.size
    z = zoom_from + (zoom_to - zoom_from) * prog
    cw = int(round(W / z * (bw / W)))
    ch = int(round(H / z * (bh / H)))
    cx = (bw - cw) * (0.5 + pan_x * prog)
    cy = (bh - ch) * (0.5 + pan_y * prog)
    cx = max(0, min(bw - cw, cx))
    cy = max(0, min(bh - ch, cy))
    return bg.crop((int(cx), int(cy), int(cx + cw), int(cy + ch))).resize((W, H), Image.Resampling.BILINEAR)


def draw_panel(draw, box, fill=(10, 15, 22, 222), outline=(35, 46, 63, 255), width=2, radius=18):
    draw.rounded_rectangle(box, radius=radius, fill=fill, outline=outline, width=width)


def render_frame(ch_idx, ch_prog, bgs):
    if ch_idx == 0:
        frame = ken_burns(bgs["hero-station.jpg"], ch_prog, 1.0, 1.07, 0.15, -0.05)
        ov = Image.new("RGBA", (W, H), (8, 11, 15, 70))
        d = ImageDraw.Draw(ov, "RGBA")
        # Left dark gradient scrim via translucent card
        draw_panel(d, (88, 690, 1340, 995), fill=(8, 11, 15, 224), outline=(0, 255, 157, 175), width=2)
        d.text((130, 725), "NOOB'S GUIDE TO OFF-GRID SURVIVAL", font=FONT_MONO, fill=(0, 255, 157, 255))
        d.text((130, 768), "Snap a Photo. Solve It Offline.", font=FONT_BOLD, fill=(235, 242, 248, 255))
        d.text((130, 845), "On-Device Photo Triage  ·  17,000+ Indexed Manual Pages  ·  Hands-Free Voice Guide", font=FONT_BODY, fill=(170, 190, 212, 255))
        draw_panel(d, (130, 910, 515, 960), fill=(0, 255, 157, 36), outline=(0, 255, 157, 210), width=2, radius=24)
        d.text((156, 922), "100% ZERO-CLOUD PRIVACY", font=FONT_MONO, fill=(0, 255, 157, 255))
        return Image.alpha_composite(frame.convert("RGBA"), ov).convert("RGB")

    if ch_idx == 1:
        frame = ken_burns(bgs["scene-engine.jpg"], ch_prog, 1.02, 1.09, -0.1, 0.0)
        ov = Image.new("RGBA", (W, H), (8, 11, 15, 55))
        d = ImageDraw.Draw(ov, "RGBA")
        # Animated emerald scanline inspecting spark plug
        scan_x = int(120 + (ch_prog * 940))
        d.line([(scan_x, 120), (scan_x, 960)], fill=(0, 255, 157, 220), width=4)
        d.rectangle((scan_x - 36, 120, scan_x, 960), fill=(0, 255, 157, 28))

        # Target box around spark plug center
        draw_panel(d, (540, 320, 1020, 690), fill=(0, 255, 157, 16), outline=(0, 255, 157, 215), width=3, radius=14)
        d.text((555, 285), "OFFLINE VISION SCAN // SPECIMEN DETECTED", font=FONT_MONO, fill=(0, 255, 157, 255))

        # Right-side Field Triage Input Panel
        draw_panel(d, (1120, 120, 1840, 960), fill=(10, 15, 22, 232), outline=(56, 189, 248, 180), width=2)
        d.text((1160, 160), "FIELD TRIAGE & VISUAL DIAGNOSTICS", font=FONT_MONO, fill=(56, 189, 248, 255))
        d.text((1160, 205), "Mechanical & Small Engine Inspection", font=FONT_H2, fill=(235, 242, 248, 255))

        tags = [
            ("Carbon-Fouled Electrode Soot", True),
            ("Rich Air-Fuel / Choke Stuck", ch_prog > 0.25),
            ("No-Start Under Compression", ch_prog > 0.45),
            ("Gap Check Required (0.030 in)", ch_prog > 0.65),
        ]
        y = 295
        for label, active in tags:
            col = (0, 255, 157, 255) if active else (130, 150, 175, 255)
            bgc = (0, 255, 157, 32) if active else (20, 28, 39, 220)
            draw_panel(d, (1160, y, 1790, y + 66), fill=bgc, outline=col, width=2, radius=10)
            prefix = "[✓] " if active else "[ ] "
            d.text((1188, y + 18), prefix + label, font=FONT_BODY, fill=col)
            y += 90

        draw_panel(d, (1160, 740, 1790, 900), fill=(15, 22, 32, 240), outline=(35, 46, 63, 255), radius=10)
        d.text((1188, 765), "PHOTO ANALYZED ON YOUR DEVICE", font=FONT_MONO, fill=(0, 255, 157, 255))
        d.text((1188, 808), "Zero Wi-Fi · Zero Cloud Uploads · Works in Blackouts", font=FONT_SMALL, fill=(195, 210, 228, 255))
        return Image.alpha_composite(frame.convert("RGBA"), ov).convert("RGB")

    if ch_idx == 2:
        frame = ken_burns(bgs["scene-engine.jpg"], ch_prog, 1.06, 1.12, 0.12, -0.05)
        ov = Image.new("RGBA", (W, H), (8, 11, 15, 115))
        d = ImageDraw.Draw(ov, "RGBA")

        draw_panel(d, (100, 90, 1180, 965), fill=(10, 15, 22, 236), outline=(0, 255, 157, 190), width=2)
        d.text((145, 130), "STRUCTURED REPAIR BRIEF // READY IN SECONDS", font=FONT_MONO, fill=(0, 255, 157, 255))
        d.text((145, 175), "1. IDENTIFIED ISSUE: Fouled Spark Plug", font=FONT_H2, fill=(235, 242, 248, 255))

        draw_panel(d, (145, 245, 1135, 365), fill=(248, 113, 113, 35), outline=(248, 113, 113, 220), width=2, radius=10)
        d.text((170, 265), "2. SAFETY WARNING", font=FONT_MONO, fill=(248, 113, 113, 255))
        d.text((170, 302), "Disconnect spark plug boot completely before removing plug or turning flywheel.", font=FONT_SMALL, fill=(245, 235, 235, 255))

        d.text((145, 395), "3. REQUIRED TOOLS", font=FONT_MONO, fill=(56, 189, 248, 255))
        d.text((145, 432), "13/16 in (21 mm) socket · Brass wire brush · 0.030 in (0.76 mm) feeler gauge", font=FONT_BODY, fill=(215, 226, 238, 255))

        d.text((145, 495), "4. STEP-BY-STEP FIELD FIX", font=FONT_MONO, fill=(56, 189, 248, 255))
        steps = [
            "1. Inspect plug tip: wet gas (flooded) vs. dry soot (rich choke / dirty filter).",
            "2. Brush electrode carbon cleanly with brass bristles and rinse with clean fuel.",
            "3. Set gap to 0.030 in (0.76 mm) and squeeze excess oil out of air filter foam.",
            "4. Thread hand-tight + 1/4 turn with socket, attach boot, pull with choke half open.",
        ]
        y = 540
        for i, st in enumerate(steps):
            hl = (0, 255, 157, 255) if int(ch_prog * 4) == i else (210, 222, 236, 255)
            d.text((145, y), st, font=FONT_BODY, fill=hl)
            y += 66

        # Hands-Free Voice Guide Dock on right
        draw_panel(d, (1240, 240, 1830, 815), fill=(12, 18, 26, 236), outline=(56, 189, 248, 210), width=2)
        d.text((1280, 280), "HANDS-FREE VOICE GUIDE", font=FONT_MONO, fill=(0, 255, 157, 255))
        d.text((1280, 325), "Natural Spoken Steps", font=FONT_H2, fill=(235, 242, 248, 255))
        d.text((1280, 385), "Step 2 of 4 Reading Aloud...", font=FONT_BODY, fill=(56, 189, 248, 255))

        # Animated waveform bars
        for b in range(22):
            bx = 1288 + b * 22
            amp = 24 + int(56 * abs(np.sin(ch_prog * 14.0 + b * 0.65)))
            d.rounded_rectangle((bx, 540 - amp, bx + 13, 540 + amp), radius=4, fill=(0, 255, 157, 230))

        draw_panel(d, (1280, 675, 1790, 755), fill=(0, 255, 157, 30), outline=(0, 255, 157, 200), radius=10)
        d.text((1315, 700), "SPACE PAUSE  ·  R REPEAT  ·  ← / → STEP", font=FONT_MONO, fill=(0, 255, 157, 255))
        return Image.alpha_composite(frame.convert("RGBA"), ov).convert("RGB")

    if ch_idx == 3:
        frame = ken_burns(bgs["scene-foraging.jpg"], ch_prog, 1.0, 1.08, -0.08, 0.04)
        ov = Image.new("RGBA", (W, H), (8, 11, 15, 95))
        d = ImageDraw.Draw(ov, "RGBA")

        # Left Search Card
        draw_panel(d, (90, 110, 1080, 960), fill=(10, 15, 22, 235), outline=(56, 189, 248, 195), width=2)
        d.text((135, 150), "INSTANT OFFLINE MANUAL SEARCH", font=FONT_MONO, fill=(56, 189, 248, 255))
        draw_panel(d, (135, 195, 1035, 265), fill=(5, 8, 12, 255), outline=(0, 255, 157, 210), width=2, radius=10)
        qtext = "bleach water   |   tourniquet   |   hemlock"
        chars = max(6, int(len(qtext) * min(1.0, ch_prog * 1.6)))
        d.text((160, 215), "Search: " + qtext[:chars], font=FONT_BODY, fill=(235, 242, 248, 255))

        hits = [
            ("Emergency Water Purification Manual", "p. 29", "6% plain bleach: 2 drops/L (8 drops/gal) clear; double if cloudy; wait 30-60m."),
            ("Emergency War Surgery Manual", "p. 543", "Apply windlass tourniquet 2-3 in above wound; place 2nd side-by-side if needed."),
            ("US Army Survival Manual FM 21-76", "p. 100", "NEVER eat mushrooms; avoid umbel carrot-family & purple-spotted stems."),
        ]
        y = 305
        for title, pg, desc in hits:
            draw_panel(d, (135, y, 1035, y + 180), fill=(18, 25, 36, 240), outline=(35, 46, 63, 255), width=2, radius=12)
            d.text((165, y + 20), title, font=FONT_H2, fill=(0, 255, 157, 255))
            d.text((920, y + 26), pg, font=FONT_MONO, fill=(56, 189, 248, 255))
            d.text((165, y + 84), desc, font=FONT_SMALL, fill=(205, 218, 232, 255))
            y += 205

        # Right Safety Guardrail Card
        draw_panel(d, (1130, 560, 1835, 960), fill=(26, 10, 12, 238), outline=(248, 113, 113, 235), width=3)
        d.text((1170, 598), "LIFE-SAFETY FORAGING GUARDRAIL", font=FONT_MONO, fill=(248, 113, 113, 255))
        d.text((1170, 646), "Never Eat Based on AI or Photo ID", font=FONT_H2, fill=(255, 235, 235, 255))
        d.text((1170, 718), "Deadly lookalikes closely mimic edible plants.", font=FONT_BODY, fill=(240, 210, 210, 255))
        d.text((1170, 762), "Noob's Guide blocks positive edibility guesses", font=FONT_BODY, fill=(240, 210, 210, 255))
        d.text((1170, 806), "and directs you straight to printed botanical keys.", font=FONT_BODY, fill=(240, 210, 210, 255))
        return Image.alpha_composite(frame.convert("RGBA"), ov).convert("RGB")

    # Chapter 4 / 5: Closing Kit + Highlights
    frame = ken_burns(bgs["scene-kit.jpg"], ch_prog, 1.0, 1.06, 0.0, -0.05)
    ov = Image.new("RGBA", (W, H), (8, 11, 15, 105))
    d = ImageDraw.Draw(ov, "RGBA")
    draw_panel(d, (140, 310, 1780, 780), fill=(8, 11, 15, 232), outline=(0, 255, 157, 210), width=3)
    d.text((200, 360), "READY WHEN THE GRID ISN'T", font=FONT_MONO, fill=(0, 255, 157, 255))
    d.text((200, 415), "Noob's Guide to Off-Grid Survival", font=FONT_BOLD, fill=(238, 244, 250, 255))
    d.text((200, 495), "Zero Subscriptions  ·  Zero Cloud Uploads  ·  Built to Run Forever Offline", font=FONT_BODY, fill=(180, 198, 218, 255))

    stats = [
        ("Photo Triage", "On-Device Inspection"),
        ("17,000+ Pages", "Instant Manual Search"),
        ("Voice Guide", "Hands-Free Readout"),
        ("Safety First", "Verified Checklists"),
    ]
    sx = 200
    for top, bot in stats:
        draw_panel(d, (sx, 575, sx + 345, 710), fill=(15, 22, 32, 240), outline=(56, 189, 248, 180), radius=12)
        d.text((sx + 24, 600), top, font=FONT_H2, fill=(0, 255, 157, 255))
        d.text((sx + 24, 652), bot, font=FONT_SMALL, fill=(205, 218, 232, 255))
        sx += 375

    return Image.alpha_composite(frame.convert("RGBA"), ov).convert("RGB")


def main():
    os.makedirs(MEDIA_DIR, exist_ok=True)
    os.makedirs(EXPORTS_DIR, exist_ok=True)

    print("[1/3] Synthesizing Kokoro-82M narration + ambient bed...")
    wav_path, timings, total_sec = build_audio_track()
    chapters_json = os.path.join(MEDIA_DIR, "chapters.json")
    with open(chapters_json, "w", encoding="utf-8") as f:
        json.dump(timings, f, indent=2)
    print(f"      Total duration: {total_sec:.2f}s | Chapters: {timings}")

    print("[2/3] Preloading scene masters...")
    bgs = {name: load_bg(name) for name in set(c["image"] for c in CHAPTERS)}

    # Export clean hero poster from Frame 15 (Chapter 1)
    poster_img = render_frame(0, 0.45, bgs)
    poster_path = os.path.join(MEDIA_DIR, "poster.webp")
    poster_img.save(poster_path, "WEBP", quality=88, method=6)
    print(f"      Saved poster: {poster_path}")

    out_mp4 = os.path.join(MEDIA_DIR, "walkthrough.mp4")
    total_frames = int(round(total_sec * FPS))
    print(f"[3/3] Rendering {total_frames} frames (1920x1080 @ {FPS}fps) via ffmpeg...")

    ffmpeg_cmd = [
        "ffmpeg", "-y",
        "-loglevel", "error",
        "-f", "rawvideo",
        "-vcodec", "rawvideo",
        "-pix_fmt", "rgb24",
        "-s", f"{W}x{H}",
        "-r", str(FPS),
        "-i", "-",
        "-i", wav_path,
        "-c:v", "libx264",
        "-profile:v", "high",
        "-level", "4.1",
        "-preset", "fast",
        "-crf", "22",
        "-pix_fmt", "yuv420p",
        "-c:a", "aac",
        "-b:a", "160k",
        "-ar", "48000",
        "-shortest",
        "-movflags", "+faststart",
        out_mp4,
    ]

    # Do NOT pipe stderr unread while feeding stdin (prevents Windows pipe buffer deadlock)
    proc = subprocess.Popen(ffmpeg_cmd, stdin=subprocess.PIPE, stderr=None)
    try:
        for f_idx in range(total_frames):
            t_sec = f_idx / FPS
            ch_idx = len(timings) - 1
            for i, tm in enumerate(timings):
                if t_sec < tm["end"]:
                    ch_idx = i
                    break
            ch_start = timings[ch_idx]["start"]
            ch_end = max(ch_start + 0.1, timings[ch_idx]["end"])
            ch_prog = max(0.0, min(1.0, (t_sec - ch_start) / (ch_end - ch_start)))

            img = render_frame(ch_idx, ch_prog, bgs)
            proc.stdin.write(img.tobytes())
            if f_idx % 300 == 0:
                print(f"      Rendered {f_idx}/{total_frames} frames...", flush=True)
        proc.stdin.close()
        rc = proc.wait()
        if rc != 0:
            raise RuntimeError(f"ffmpeg failed with exit code {rc}")
    except Exception:
        proc.kill()
        raise

    sz_mb = os.path.getsize(out_mp4) / (1024 * 1024)
    print(f"[OK] Generated {out_mp4} ({sz_mb:.2f} MB)")


if __name__ == "__main__":
    main()
