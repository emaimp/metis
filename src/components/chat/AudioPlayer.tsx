import { useEffect, useRef, useState } from "react";
import { Mic, Pause, Play, Repeat, RotateCcw, RotateCw, Square } from "lucide-react";

interface Props {
  src: string | null;
  autoPlay?: boolean;
  voiceLabel?: string;
  voiceFull?: string;
  voiceFeedback?: string | null;
  onVoiceOpen?: () => void;
}

function fmtTime(s: number): string {
  if (!isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
}

export default function AudioPlayer({ src, autoPlay = true, voiceLabel = "default", voiceFull = "default", voiceFeedback = null, onVoiceOpen }: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);
  const [isLoop, setIsLoop] = useState(false);

  // Update src, loop and autoplay
  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !src) return;
    audio.src = src;
    audio.loop = isLoop;
    audio.load();
    if (autoPlay) {
      audio.play().catch(() => setIsPlaying(false));
    }
  }, [src, autoPlay, isLoop]);

  useEffect(() => {
    if (audioRef.current) audioRef.current.loop = isLoop;
  }, [isLoop]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    const onTime = () => setCurrent(audio.currentTime);
    const onMeta = () => setDuration(audio.duration || 0);
    const onEnded = () => setIsPlaying(false);
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    audio.addEventListener("timeupdate", onTime);
    audio.addEventListener("loadedmetadata", onMeta);
    audio.addEventListener("ended", onEnded);
    audio.addEventListener("play", onPlay);
    audio.addEventListener("pause", onPause);
    return () => {
      audio.removeEventListener("timeupdate", onTime);
      audio.removeEventListener("loadedmetadata", onMeta);
      audio.removeEventListener("ended", onEnded);
      audio.removeEventListener("play", onPlay);
      audio.removeEventListener("pause", onPause);
    };
  }, [src]);

  const isDisabled = !src;

  const togglePlay = () => {
    const a = audioRef.current;
    if (!a) return;
    if (isPlaying) a.pause();
    else a.play().catch(() => {});
  };

  const handleStop = () => {
    const a = audioRef.current;
    if (!a) return;
    a.pause();
    a.currentTime = 0;
    setIsPlaying(false);
  };

  const handleRewind = () => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = Math.max(0, a.currentTime - 5);
  };

  const handleForward = () => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = Math.min(duration || a.duration || 0, a.currentTime + 5);
  };

  const handleSeek = (v: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = v;
    setCurrent(v);
  };

  return (
    <div className={`shrink-0 border-t border-zinc-800 bg-zinc-900 ${isDisabled ? "opacity-60" : ""}`}>
      <div className="mx-auto flex max-w-3xl flex-col gap-2 px-3 py-2 sm:px-4">
        {/* Timeline */}
        <div className="flex items-center gap-2">
          <span className="shrink-0 text-[11px] tabular-nums text-zinc-400">{fmtTime(current)}</span>
          <input
            type="range"
            min={0}
            max={duration || 0}
            step={0.1}
            value={current}
            onChange={(e) => handleSeek(Number(e.target.value))}
            disabled={isDisabled}
            className="h-1 flex-1 cursor-pointer accent-white disabled:cursor-not-allowed disabled:opacity-30"
            aria-label="Seek"
          />
          <span className="shrink-0 text-[11px] tabular-nums text-zinc-500">{fmtTime(duration)}</span>
        </div>

        {/* Controls */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={handleStop}
              disabled={isDisabled}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Stop"
              title="Stop"
            >
              <Square className="h-3 w-3" />
            </button>
            <button
              type="button"
              onClick={handleRewind}
              disabled={isDisabled}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Rewind 5s"
              title="Rewind 5s"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={togglePlay}
              disabled={isDisabled}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-white text-zinc-900 hover:bg-zinc-100 disabled:cursor-not-allowed disabled:opacity-40"
              aria-label={isPlaying ? "Pause" : "Play"}
              title={isPlaying ? "Pause" : "Play"}
            >
              {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
            </button>
            <button
              type="button"
              onClick={handleForward}
              disabled={isDisabled}
              className="flex h-7 w-7 items-center justify-center rounded-full bg-zinc-800 text-zinc-300 hover:bg-zinc-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
              aria-label="Forward 5s"
              title="Forward 5s"
            >
              <RotateCw className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsLoop((v) => !v)}
              disabled={isDisabled}
              className={`flex h-7 w-7 items-center justify-center rounded-full hover:bg-zinc-700 hover:text-white disabled:cursor-not-allowed disabled:opacity-30 ${
                isLoop ? "bg-zinc-700 text-white border border-zinc-600" : "bg-zinc-800 text-zinc-300"
              }`}
              aria-label={isLoop ? "Disable loop" : "Enable loop"}
              aria-pressed={isLoop}
              title={isLoop ? "Loop ON" : "Loop OFF"}
            >
              <Repeat className="h-3.5 w-3.5" />
            </button>
          </div>

          {/* Voice selector — extreme right, same height as buttons */}
          <div className="flex items-center gap-2">
            {voiceFeedback && (
              <span className="max-w-[200px] truncate text-[11px] text-amber-400">{voiceFeedback}</span>
            )}
            <button
              type="button"
              onClick={onVoiceOpen}
              className="flex h-7 items-center gap-1.5 rounded-full border border-zinc-700 bg-zinc-800 px-2.5 text-xs text-zinc-300 hover:bg-zinc-700 hover:text-white"
              aria-label="Voice"
              title={voiceFull}
            >
              <Mic className="h-3 w-3" />
              <span className="max-w-[80px] truncate">{voiceLabel}</span>
            </button>
          </div>
        </div>

        {/* Hidden audio element */}
        <audio ref={audioRef} preload="metadata" className="hidden" />
      </div>
    </div>
  );
}
