# n8n-nodes-synthcue

Official **n8n Community Node** for [SynthCue](https://synthcue.com) — programmable text-to-speech, broadcast `-14 LUFS` audio mastering, `@remotion/captions` JSON, multi-scene timelines with **Partial Scene Cache (`$0.00` on unchanged scenes)**, and timeline-matched **SRT dubbing** at **$3.50 / 1M characters** (10×–20× lower than subscription TTS).

Supports **`usableAsTool: true`** so you can attach SynthCue directly to an **n8n AI Agent** node.

[![Watch 45s SynthCue Pipeline Demo](https://synthcue.com/media/synthcue-demo-poster.webp)](https://synthcue.com/#demo)

> Start free with **28,500 characters (~30 minutes of narration)** — no credit card required at [app.synthcue.com](https://app.synthcue.com).

## Installation

### In n8n (Recommended)
1. Open **Settings → Community Nodes** in your n8n instance.
2. Click **Install a community node**.
3. Enter `n8n-nodes-synthcue` and click **Install**.

### Via npm (Self-Hosted)
```bash
npm install n8n-nodes-synthcue
```

## Credentials

1. Create a scoped Bearer API key at [app.synthcue.com/keys](https://app.synthcue.com/keys) (with optional per-minute spend cap to guard autonomous loops).
2. In n8n, create a new **SynthCue API** credential and paste your API key.
3. Click **Test** — n8n verifies your key against `GET /v1/balance`.

## Operations

| Operation | Endpoint | Output |
| --- | --- | --- |
| **Generate Speech** | `POST /v1/tts/generate` | Binary MP3/WAV/Opus/FLAC + `audio_url`, `srt_url`, `ass_url`, `captions_url`, `duration_sec`, `cost_usd` |
| **Render Multi-Scene Timeline** | `POST /v1/timeline/render` | Binary `-14 LUFS` master audio + `timeline_url`, `total_frames`, `scenes_cached`, `captions_url`, `srt_url`, `ass_url` |
| **Dub SRT File** | `POST /v1/dub/srt` | Binary dubbed audio (from raw SRT text or incoming binary `.srt` file) + `overflow_warnings` |
| **List Voices** | `GET /v1/voices` | 46 commercial-safe voices across 10 global languages + 6 Studio Blends |
| **Check Balance** | `GET /v1/balance` | USD balance, 12-month rolling expiry, tier rate, estimated characters remaining |

## AI Agent Tool Support (`usableAsTool: true`)

Attach **SynthCue** directly to the **Tools** input of an n8n **AI Agent** node. Your agent can discover voices, check balance, generate speech, render multi-scene timelines, and dub SRT files autonomously.

## Included Workflow Templates

Import any JSON file from [`./templates/`](./templates/):
- `templates/youtube-shorts-timeline.json` — Multi-scene Shorts narration + karaoke captions + binary MP3
- `templates/srt-auto-dubbing.json` — Timeline-matched SRT dubbing with `strict_speedup`
- `templates/ai-agent-voice-tool.json` — Mount SynthCue inside an n8n AI Agent node

## Verification & Provenance

This package has **zero runtime dependencies**, passes `npx @n8n/scan-community-package .`, and publishes to npm via GitHub Actions with `--provenance`.

## License

MIT — [SynthCue](https://synthcue.com)
