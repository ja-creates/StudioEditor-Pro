import { useState, useEffect, useCallback, useRef } from 'react';
import { 
  Play, Pause, SkipBack, SkipForward, Scissors, Trash2, 
  Plus, Download, Settings, Film 
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

// Types matching the spec
export interface Clip {
  id: string;
  start: number;      // frame
  end: number;        // frame
  track: number;
  name: string;
  mediaRef: string;   // asset id
  color?: string;
}

export interface Asset {
  id: string;
  name: string;
  type: 'video' | 'audio' | 'image';
  duration: number;   // frames @ 30fps
  url: string;
  thumbnail?: string;
}

export interface TimelineState {
  clips: Clip[];
  currentTime: number; // current frame
  duration: number;    // total frames
  zoom: number;        // pixels per frame
  selectedClipId: string | null;
}

// Pure engine functions (deterministic, immutable)
const createInitialState = (): TimelineState => ({
  clips: [
    { id: 'c1', start: 0, end: 150, track: 0, name: 'Intro.mp4', mediaRef: 'a1', color: '#3b82f6' },
    { id: 'c2', start: 120, end: 320, track: 0, name: 'Main B-roll', mediaRef: 'a2', color: '#3b82f6' },
    { id: 'c3', start: 80, end: 280, track: 1, name: 'Voiceover.wav', mediaRef: 'a3', color: '#22c55e' },
  ],
  currentTime: 0,
  duration: 600, // 20 seconds @ 30fps
  zoom: 4,       // 4px per frame
  selectedClipId: null,
});

const updateTimeline = (state: TimelineState, updates: Partial<TimelineState>): TimelineState => ({
  ...state,
  ...updates,
});

const addClip = (state: TimelineState, clip: Omit<Clip, 'id'>): TimelineState => {
  const newClip: Clip = {
    ...clip,
    id: 'clip_' + Date.now(),
  };
  return {
    ...state,
    clips: [...state.clips, newClip],
    selectedClipId: newClip.id,
  };
};

const moveClip = (state: TimelineState, clipId: string, newStart: number): TimelineState => {
  return {
    ...state,
    clips: state.clips.map(clip =>
      clip.id === clipId
        ? { ...clip, start: Math.max(0, newStart), end: Math.max(0, newStart + (clip.end - clip.start)) }
        : clip
    ),
  };
};

const trimClip = (state: TimelineState, clipId: string, edge: 'start' | 'end', newFrame: number): TimelineState => {
  return {
    ...state,
    clips: state.clips.map(clip => {
      if (clip.id !== clipId) return clip;
      if (edge === 'start') {
        const newStart = Math.max(0, Math.min(newFrame, clip.end - 1));
        return { ...clip, start: newStart };
      } else {
        const newEnd = Math.max(clip.start + 1, newFrame);
        return { ...clip, end: newEnd };
      }
    }),
  };
};

const deleteClip = (state: TimelineState, clipId: string): TimelineState => {
  const newClips = state.clips.filter(c => c.id !== clipId);
  return {
    ...state,
    clips: newClips,
    selectedClipId: state.selectedClipId === clipId ? null : state.selectedClipId,
  };
};

const selectClip = (state: TimelineState, clipId: string | null): TimelineState => ({
  ...state,
  selectedClipId: clipId,
});

const setCurrentTime = (state: TimelineState, frame: number): TimelineState => ({
  ...state,
  currentTime: Math.max(0, Math.min(frame, state.duration)),
});

// Sample assets
const sampleAssets: Asset[] = [
  { id: 'a1', name: 'Intro.mp4', type: 'video', duration: 150, url: 'https://test-streams.github.io/streams/xbox/stream.m3u8' },
  { id: 'a2', name: 'B-roll.mp4', type: 'video', duration: 200, url: '' },
  { id: 'a3', name: 'Voiceover.wav', type: 'audio', duration: 200, url: '' },
  { id: 'a4', name: 'Ending.mp4', type: 'video', duration: 90, url: '' },
];

const FPS = 30;

function formatTimecode(frames: number): string {
  const totalSeconds = frames / FPS;
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = Math.floor(totalSeconds % 60);
  const frame = Math.floor(frames % FPS);
  return `${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}:${frame.toString().padStart(2, '0')}`;
}

function App() {
  const [timeline, setTimeline] = useState<TimelineState>(createInitialState);
  const [isPlaying, setIsPlaying] = useState(false);
  const [assets, setAssets] = useState<Asset[]>(sampleAssets);
  const [draggedAsset, setDraggedAsset] = useState<Asset | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const playIntervalRef = useRef<number | null>(null);
  const timelineRef = useRef<HTMLDivElement>(null);
  const previewVideoRef = useRef<HTMLVideoElement>(null);

  const selectedClip = timeline.clips.find(c => c.id === timeline.selectedClipId) || null;

  // Playback loop (deterministic frame stepping)
  const togglePlayback = useCallback(() => {
    if (isPlaying) {
      if (playIntervalRef.current) {
        cancelAnimationFrame(playIntervalRef.current);
        playIntervalRef.current = null;
      }
      setIsPlaying(false);
    } else {
      setIsPlaying(true);
      const startTime = performance.now();
      const startFrame = timeline.currentTime;

      const tick = (now: number) => {
        const elapsed = (now - startTime) / 1000;
        const newFrame = Math.floor(startFrame + elapsed * FPS);
        
        if (newFrame >= timeline.duration) {
          setTimeline(prev => setCurrentTime(prev, timeline.duration));
          setIsPlaying(false);
          return;
        }
        
        setTimeline(prev => setCurrentTime(prev, newFrame));
        playIntervalRef.current = requestAnimationFrame(tick);
      };
      
      playIntervalRef.current = requestAnimationFrame(tick);
    }
  }, [isPlaying, timeline.currentTime, timeline.duration]);

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement) return;

      switch (e.key.toLowerCase()) {
        case ' ':
          e.preventDefault();
          togglePlayback();
          break;
        case 'arrowleft':
          setTimeline(prev => setCurrentTime(prev, prev.currentTime - 1));
          break;
        case 'arrowright':
          setTimeline(prev => setCurrentTime(prev, prev.currentTime + 1));
          break;
        case 'delete':
        case 'backspace':
          if (timeline.selectedClipId) {
            setTimeline(prev => deleteClip(prev, prev.selectedClipId!));
          }
          break;
        case 'escape':
          setTimeline(prev => selectClip(prev, null));
          break;
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [togglePlayback, timeline.selectedClipId]);

  // Cleanup playback on unmount
  useEffect(() => {
    return () => {
      if (playIntervalRef.current) cancelAnimationFrame(playIntervalRef.current);
    };
  }, []);

  // === Real preview video sync (loads asset when clip selected) ===
  useEffect(() => {
    const videoEl = previewVideoRef.current;
    if (!videoEl || !selectedClip) return;

    const asset = assets.find(a => a.id === selectedClip.mediaRef);
    if (!asset || !asset.url) return;

    // Only update src if different (avoid reloads)
    if (videoEl.src !== asset.url) {
      videoEl.src = asset.url;
      videoEl.load();
    }

    // Seek to clip start when first selecting
    const targetTime = selectedClip.start / FPS;
    if (Math.abs(videoEl.currentTime - targetTime) > 0.5) {
      videoEl.currentTime = targetTime;
    }
  }, [selectedClip, assets]);

  // Keep preview video in sync with timeline during playback/scrub
  useEffect(() => {
    const videoEl = previewVideoRef.current;
    if (!videoEl || !selectedClip) return;

    const asset = assets.find(a => a.id === selectedClip.mediaRef);
    if (!asset || !asset.url) return;

    const targetTime = Math.max(0, (timeline.currentTime - selectedClip.start) / FPS);

    // Only seek if difference is noticeable (prevents feedback loops)
    if (Math.abs(videoEl.currentTime - targetTime) > 0.1) {
      videoEl.currentTime = targetTime;
    }

    // Auto-play/pause preview video with timeline
    if (isPlaying && videoEl.paused) {
      videoEl.play().catch(() => {});
    } else if (!isPlaying && !videoEl.paused) {
      videoEl.pause();
    }
  }, [timeline.currentTime, isPlaying, selectedClip, assets]);

  // Seek on ruler click
  const handleRulerClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!timelineRef.current) return;
    
    const rect = timelineRef.current.getBoundingClientRect();
    const x = e.clientX - rect.left - 72; // account for track label width
    const frame = Math.floor(x / timeline.zoom);
    
    setTimeline(prev => setCurrentTime(prev, Math.max(0, Math.min(frame, prev.duration))));
    
    if (isPlaying) {
      togglePlayback(); // pause on manual seek
    }
  };

  // Clip selection
  const handleClipClick = (clipId: string, e: React.MouseEvent) => {
    e.stopPropagation();
    setTimeline(prev => selectClip(prev, clipId));
  };

  // Simple drag to move clip (basic implementation - can be greatly improved)
  const handleClipDragStart = (clipId: string, e: React.DragEvent) => {
    e.dataTransfer.setData('text/plain', clipId);
  };

  const handleTrackDrop = (trackIndex: number, e: React.DragEvent) => {
    e.preventDefault();
    const clipId = e.dataTransfer.getData('text/plain');
    
    if (clipId.startsWith('clip_')) {
      // Moving existing clip
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const x = e.clientX - rect.left;
      const newStart = Math.floor(x / timeline.zoom);
      
      setTimeline(prev => moveClip(prev, clipId, newStart));
    } else if (draggedAsset) {
      // Adding new clip from media bin
      const rect = (e.currentTarget as HTMLElement).getBoundingClientRect();
      const x = e.clientX - rect.left;
      const startFrame = Math.floor(x / timeline.zoom);
      
      const newClip: Omit<Clip, 'id'> = {
        start: startFrame,
        end: startFrame + draggedAsset.duration,
        track: trackIndex,
        name: draggedAsset.name,
        mediaRef: draggedAsset.id,
        color: draggedAsset.type === 'video' ? '#3b82f6' : '#22c55e',
      };
      
      setTimeline(prev => addClip(prev, newClip));
      setDraggedAsset(null);
    }
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  // Drag from media bin
  const handleAssetDragStart = (asset: Asset) => {
    setDraggedAsset(asset);
  };

  // Basic trim (simplified - click near edge to trim in future versions)
  const handleTrim = (clipId: string, edge: 'start' | 'end', deltaFrames: number) => {
    setTimeline(prev => {
      const clip = prev.clips.find(c => c.id === clipId);
      if (!clip) return prev;
      
      const newFrame = edge === 'start' 
        ? clip.start + deltaFrames 
        : clip.end + deltaFrames;
      
      return trimClip(prev, clipId, edge, newFrame);
    });
  };

  // === REAL MEDIA IMPORT (Milestone 2) ===
  const handleImportMedia = () => {
    if (fileInputRef.current) {
      fileInputRef.current.click();
    }
  };

  const handleFileSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    const newAssets: Asset[] = [];

    for (const file of Array.from(files)) {
      const isVideo = file.type.startsWith('video/');
      const isAudio = file.type.startsWith('audio/');
      if (!isVideo && !isAudio) continue;

      const url = URL.createObjectURL(file);

      // Probe duration using a temporary media element
      let durationFrames = 300; // default ~10s
      try {
        const media = isVideo ? document.createElement('video') : document.createElement('audio');
        media.src = url;
        await new Promise<void>((resolve) => {
          media.onloadedmetadata = () => {
            const frames = Math.floor((media.duration || 10) * FPS);
            durationFrames = Math.max(30, frames);
            resolve();
          };
          media.onerror = () => resolve();
          // Fallback timeout
          setTimeout(resolve, 2000);
        });
      } catch (_) {
        // keep default
      }

      const newAsset: Asset = {
        id: 'asset_' + Date.now() + '_' + Math.random().toString(36).slice(2, 8),
        name: file.name,
        type: isVideo ? 'video' : 'audio',
        duration: durationFrames,
        url,
      };

      newAssets.push(newAsset);
    }

    if (newAssets.length > 0) {
      setAssets(prev => [...prev, ...newAssets]);
      // Optionally auto-select the first new one or show toast
    }

    // Reset input so same file can be imported again if needed
    e.target.value = '';
  };

  // Render timeline clips
  const renderClips = (trackIndex: number) => {
    return timeline.clips
      .filter(clip => clip.track === trackIndex)
      .map(clip => {
        const left = clip.start * timeline.zoom;
        const width = (clip.end - clip.start) * timeline.zoom;
        const isSelected = clip.id === timeline.selectedClipId;

        return (
          <div
            key={clip.id}
            className={`clip ${isSelected ? 'selected' : ''}`}
            style={{
              left: `${left}px`,
              width: `${Math.max(40, width)}px`,
              background: clip.color || '#3b82f6',
            }}
            draggable
            onDragStart={(e) => handleClipDragStart(clip.id, e)}
            onClick={(e) => handleClipClick(clip.id, e)}
          >
            <div className="trim-handle left" onClick={(e) => { e.stopPropagation(); handleTrim(clip.id, 'start', -5); }} />
            <div className="clip-name">{clip.name}</div>
            <div className="trim-handle right" onClick={(e) => { e.stopPropagation(); handleTrim(clip.id, 'end', 5); }} />
          </div>
        );
      });
  };

  // Playhead position
  const playheadLeft = timeline.currentTime * timeline.zoom + 72; // + track label width

  return (
    <div className="app">
      {/* Header */}
      <header className="app-header">
        <div className="app-header-left">
          <div className="logo">
            <Film size={20} className="icon" />
            <span>StudioEditor Pro</span>
          </div>
          <div className="project-name">Untitled Project • v1.0</div>
        </div>
        
        <div className="app-header-right">
          <button className="btn btn-secondary" onClick={() => alert('Export coming in Milestone 8')}>
            <Download size={16} /> Export
          </button>
          <button className="btn-icon" title="Settings">
            <Settings size={18} />
          </button>
        </div>
      </header>

      {/* Workspace */}
      <div className="workspace">
        
        {/* Preview Monitor */}
        <div className="preview-panel">
          <div className="preview-header">
            <div>Program Monitor</div>
            <div className="mono" style={{ fontSize: '11px' }}>
              {formatTimecode(timeline.currentTime)} / {formatTimecode(timeline.duration)}
            </div>
          </div>
          <div className="preview-container">
            <div 
              className="preview-canvas" 
              style={{ 
                width: '640px', 
                height: '360px',
                background: '#0a0a0c',
                position: 'relative',
                overflow: 'hidden'
              }}
            >
              {/* Real video preview (shows when a clip with media is selected) */}
              <video
                ref={previewVideoRef}
                style={{
                  width: '100%',
                  height: '100%',
                  objectFit: 'contain',
                  display: selectedClip && assets.find(a => a.id === selectedClip.mediaRef)?.url ? 'block' : 'none',
                  background: '#000'
                }}
                muted
                playsInline
              />

              {/* Placeholder when no real media selected */}
              {(!selectedClip || !assets.find(a => a.id === selectedClip.mediaRef)?.url) && (
                <div style={{ 
                  position: 'absolute', 
                  inset: 0, 
                  display: 'flex', 
                  alignItems: 'center', 
                  justifyContent: 'center',
                  flexDirection: 'column',
                  color: '#666'
                }}>
                  <Film size={48} style={{ marginBottom: 12, opacity: 0.3 }} />
                  <div style={{ fontSize: '13px' }}>Preview • WebGPU Render Graph (coming)</div>
                  <div style={{ fontSize: '11px', marginTop: 4, opacity: 0.6, textAlign: 'center' }}>
                    {selectedClip ? selectedClip.name : 'No clip selected'}<br />
                    Import real video files to see them here
                  </div>
                </div>
              )}
              
              {/* Timecode overlay */}
              <div className="timecode-overlay mono">
                {formatTimecode(timeline.currentTime)}
              </div>
            </div>
          </div>
        </div>

        {/* Media Bin */}
        <div className="media-bin">
          <div className="panel-header">
            <span>Media Bin</span>
            <button 
              className="btn-icon" 
              title="Import media files (video/audio)"
              onClick={handleImportMedia}
            >
              <Plus size={16} />
            </button>
            {/* Hidden file input for real import */}
            <input
              ref={fileInputRef}
              type="file"
              accept="video/*,audio/*"
              multiple
              style={{ display: 'none' }}
              onChange={handleFileSelect}
            />
          </div>
          <div className="panel-content">
            <div className="media-grid">
              {assets.map(asset => (
                <div
                  key={asset.id}
                  className="media-item"
                  draggable
                  onDragStart={() => handleAssetDragStart(asset)}
                  onClick={() => {
                    // Quick add to track 0 at current time
                    const newClip: Omit<Clip, 'id'> = {
                      start: timeline.currentTime,
                      end: timeline.currentTime + asset.duration,
                      track: 0,
                      name: asset.name,
                      mediaRef: asset.id,
                      color: asset.type === 'video' ? '#3b82f6' : '#22c55e',
                    };
                    setTimeline(prev => addClip(prev, newClip));
                  }}
                >
                  <div className="media-thumb">
                    <Film size={28} className="play-icon" />
                  </div>
                  <div className="media-info">
                    <div className="media-name">{asset.name}</div>
                    <div className="media-meta">
                      {Math.floor(asset.duration / FPS)}s • {asset.type}
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div style={{ marginTop: 16, fontSize: '11px', color: 'var(--text-muted)', padding: '0 4px' }}>
              Drag clips to timeline or click to add at playhead
            </div>
          </div>
        </div>

        {/* Timeline */}
        <div className="timeline">
          <div className="panel-header" style={{ borderBottom: 'none' }}>
            <span>Timeline • {timeline.clips.length} clips • {formatTimecode(timeline.duration)}</span>
            <div style={{ fontSize: '11px', color: 'var(--text-muted)' }}>
              Zoom: {timeline.zoom}px/frame
            </div>
          </div>

          {/* Ruler */}
          <div 
            className="timeline-ruler" 
            ref={timelineRef}
            onClick={handleRulerClick}
          >
            <div className="ruler-ticks">
              {Array.from({ length: Math.ceil(timeline.duration / 30) + 1 }).map((_, i) => {
                const frame = i * 30;
                const left = frame * timeline.zoom + 72;
                const isMajor = i % 2 === 0;
                return (
                  <div 
                    key={i}
                    className={`ruler-tick ${isMajor ? 'major' : ''}`}
                    style={{ left: `${left}px` }}
                  />
                );
              })}
            </div>
            
            {/* Time labels */}
            {Array.from({ length: Math.ceil(timeline.duration / 60) + 1 }).map((_, i) => {
              const frame = i * 60;
              if (frame > timeline.duration) return null;
              const left = frame * timeline.zoom + 72;
              return (
                <div 
                  key={i} 
                  className="ruler-label mono" 
                  style={{ left: `${left}px` }}
                >
                  {formatTimecode(frame)}
                </div>
              );
            })}
          </div>

          {/* Tracks */}
          <div className="timeline-tracks" style={{ position: 'relative' }}>
            {[0, 1, 2, 3].map(trackIndex => (
              <div 
                key={trackIndex} 
                className="track"
                onDragOver={handleDragOver}
                onDrop={(e) => handleTrackDrop(trackIndex, e)}
              >
                <div className="track-label">V{trackIndex + 1}</div>
                <div className="track-content">
                  {renderClips(trackIndex)}
                </div>
              </div>
            ))}

            {/* Playhead */}
            <div 
              className="playhead" 
              style={{ left: `${playheadLeft}px` }}
            />
          </div>
        </div>

        {/* Inspector */}
        <div className="inspector">
          <div className="panel-header">
            <span>Inspector</span>
          </div>
          <div className="panel-content inspector-content">
            {selectedClip ? (
              <>
                <div className="inspector-section">
                  <h4>Clip Properties</h4>
                  <div className="property-row">
                    <label>Name</label>
                    <input type="text" value={selectedClip.name} readOnly />
                  </div>
                  <div className="property-row">
                    <label>Start (frame)</label>
                    <input 
                      type="number" 
                      value={selectedClip.start} 
                      onChange={(e) => {
                        const val = parseInt(e.target.value) || 0;
                        setTimeline(prev => moveClip(prev, selectedClip.id, val));
                      }} 
                    />
                  </div>
                  <div className="property-row">
                    <label>Duration</label>
                    <input 
                      type="number" 
                      value={selectedClip.end - selectedClip.start} 
                      onChange={(e) => {
                        const val = parseInt(e.target.value) || 1;
                        setTimeline(prev => trimClip(prev, selectedClip.id, 'end', selectedClip.start + val));
                      }} 
                    />
                  </div>
                  <div className="property-row">
                    <label>Track</label>
                    <select 
                      value={selectedClip.track}
                      onChange={(e) => {
                        const newTrack = parseInt(e.target.value);
                        setTimeline(prev => ({
                          ...prev,
                          clips: prev.clips.map(c => 
                            c.id === selectedClip.id ? { ...c, track: newTrack } : c
                          )
                        }));
                      }}
                    >
                      {[0,1,2,3].map(t => <option key={t} value={t}>Track V{t+1}</option>)}
                    </select>
                  </div>
                </div>

                <div className="inspector-section">
                  <h4>Actions</h4>
                  <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
                    <button 
                      className="btn btn-secondary" 
                      style={{ fontSize: '12px', padding: '6px 12px' }}
                      onClick={() => setTimeline(prev => deleteClip(prev, selectedClip.id))}
                    >
                      <Trash2 size={14} style={{ marginRight: 6 }} /> Delete Clip
                    </button>
                    <button 
                      className="btn btn-secondary" 
                      style={{ fontSize: '12px', padding: '6px 12px' }}
                      onClick={() => {
                        // Split at current time (simple demo)
                        const splitPoint = timeline.currentTime;
                        if (splitPoint > selectedClip.start && splitPoint < selectedClip.end) {
                          const leftClip = { ...selectedClip, end: splitPoint };
                          const rightClip: Clip = {
                            ...selectedClip,
                            id: 'clip_' + Date.now(),
                            start: splitPoint,
                          };
                          setTimeline(prev => ({
                            ...prev,
                            clips: [
                              ...prev.clips.filter(c => c.id !== selectedClip.id),
                              leftClip,
                              rightClip
                            ],
                            selectedClipId: rightClip.id
                          }));
                        }
                      }}
                    >
                      <Scissors size={14} style={{ marginRight: 6 }} /> Split at Playhead
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="empty-state">
                <Settings size={32} />
                <p style={{ marginTop: 12 }}>Select a clip on the timeline<br />to view properties</p>
              </div>
            )}
          </div>
        </div>

        {/* Transport Controls */}
        <div className="transport">
          <div className="transport-left">
            <button className="btn-icon" onClick={() => setTimeline(prev => setCurrentTime(prev, 0))} title="Go to start">
              <SkipBack size={18} />
            </button>
            <button 
              className="btn-icon" 
              onClick={togglePlayback}
              title={isPlaying ? "Pause (Space)" : "Play (Space)"}
            >
              {isPlaying ? <Pause size={20} /> : <Play size={20} />}
            </button>
            <button className="btn-icon" onClick={() => setTimeline(prev => setCurrentTime(prev, prev.currentTime + 1))} title="Step forward">
              <SkipForward size={18} />
            </button>
          </div>

          <div className="transport-center">
            <div className="time-display mono">
              {formatTimecode(timeline.currentTime)} <span style={{ color: 'var(--text-muted)' }}>/</span> {formatTimecode(timeline.duration)}
            </div>
          </div>

          <div className="transport-right">
            <div className="zoom-control">
              <span>Zoom</span>
              <input 
                type="range" 
                min="1" 
                max="12" 
                step="0.5"
                value={timeline.zoom} 
                onChange={(e) => setTimeline(prev => ({ ...prev, zoom: parseFloat(e.target.value) }))}
                className="zoom-slider"
              />
              <span style={{ minWidth: 28, textAlign: 'right' }}>{timeline.zoom.toFixed(1)}x</span>
            </div>
            
            <button className="btn btn-secondary" style={{ fontSize: '12px', padding: '6px 14px' }} onClick={() => {
              // Reset demo
              setTimeline(createInitialState());
              setIsPlaying(false);
            }}>
              Reset Demo
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

export default App;