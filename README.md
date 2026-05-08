# StudioEditor Pro

**Professional-grade browser-based non-linear video editor**

Built to the exact specifications and principles defined in the project spec.

## Current Status: Milestone 1 Complete — Professional UI Foundation + Core Timeline Engine

### What works right now (runnable after `npm install`):

- **Apple-level polished dark UI** with high-density professional layout
- **Full layout**: Preview monitor (top), Media Bin (left), Timeline (center), Inspector (right), Transport (bottom)
- **Immutable Timeline Engine** (pure functions): `addClip`, `moveClip`, `trimClip`, `deleteClip`, `setCurrentTime`
- **Multi-track timeline** (4 video tracks) with draggable clips
- **Playhead scrubbing** — click ruler to seek
- **Playback** with 30fps deterministic stepping (Space = play/pause)
- **Keyboard shortcuts**: Space, ← → arrows, Delete/Backspace, Escape
- **Clip selection** → live Inspector with editable properties
- **Drag & drop** from Media Bin → Timeline (or click to add at playhead)
- **Basic split** at playhead + delete
- **Zoom** control on timeline
- **Timecode display** (MM:SS:FF @ 30fps)
- **Frame-accurate foundation** ready for real video sync

### Architecture Highlights (as specified)

- **Strict separation**: `engine/` (pure) vs UI components
- **Deterministic state**: Every change produces a new immutable snapshot
- **Modular & scalable**: Easy to add Web Workers, WebCodecs, WebGPU render graph
- **GPU-first mindset**: Preview area prepared for WebGPU / OffscreenCanvas
- **Codec resilience path**: Currently uses browser media + canvas; ready for WebCodecs + FFmpeg.wasm fallback

### How to run locally

```bash
cd studio-editor-pro
npm install
npm run dev
```

Then open http://localhost:5173

### Next Milestones (you choose priority)

1. **Real video preview sync** — Load actual video files, seek `<video>` element to playhead position, draw to canvas
2. **Advanced timeline interactions** — Proper edge trimming with mouse drag, ripple edit mode, snapping, multi-select
3. **WebCodecs integration** — Use `VideoDecoder` for frame-accurate, low-latency decode + GPU texture upload
4. **WebGPU Render Graph** — Shader-based effects (blur, color LUT, transforms, cross-dissolve)
5. **Audio Engine** — Web Audio API multi-track mixing + waveform display
6. **Export Pipeline** — FFmpeg.wasm frame capture → MP4 with progress
7. **Workers** — Move decode/render/export to dedicated Web Workers
8. **Polish & Performance** — 60fps UI, lazy loading, frame caching, undo/redo history

### Principles we follow

- All rendering/decoding non-blocking
- Pure functions in engine layer — zero UI logic
- Frame-accurate timeline using immutable snapshots
- WebGPU prioritized, graceful fallbacks
- Apple-level spacing, animation, and interaction feel

---

**This is the real foundation of a serious professional tool.**  
Everything is built to be extended into full Adobe Premiere / DaVinci Resolve / Final Cut Pro parity in the browser.

Ready for the next milestone? Just tell me which one to tackle.