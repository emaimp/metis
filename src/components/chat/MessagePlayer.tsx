import { useEffect, useRef, useState } from "react";
import { Lock, Pause, Play, RotateCw, Volume2 } from "lucide-react";

interface Props {
  src: string | null;
  canPlay: boolean;
  disabled: boolean;
  disabledReason?: string;
  loading: boolean;
  needsGeneration: boolean;
  playing: boolean;
  onPlayRequest: () => void;
  onPauseRequest: () => void;
  onGenerate: () => void;
  onRegenerate: () => void;
  onEnded: () => void;
}

function fmtTime(s: number): string {
  if (!isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  const sec = Math.floor(s % 60);
  return `${m}:${String(sec).padStart(2, "0")}`;
}

export default function MessagePlayer({
  src,
  canPlay,
  disabled,
  disabledReason,
  loading,
  needsGeneration,
  playing,
  onPlayRequest,
  onPauseRequest,
  onGenerate,
  onRegenerate,
  onEnded,
}: Props) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [duration, setDuration] = useState(0);
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const a = audioRef.current;
    if (!a || !src) return;
    if (a.getAttribute("src") !== src) {
      a.src = src;
      a.load();
    }
    if (playing) {
      a.play().catch(() => {});
    }
  }, [src, playing]);

  useEffect(() => {
    if (!playing) audioRef.current?.pause();
  }, [playing]);

  useEffect(() => {
    const a = audioRef.current;
    if (!a) return;
    const onTime = () => setCurrent(a.currentTime);
    const onMeta = () => setDuration(a.duration || 0);
    const onEnd = () => {
      setIsPlaying(false);
      onEnded();
    };
    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);
    a.addEventListener("timeupdate", onTime);
    a.addEventListener("loadedmetadata", onMeta);
    a.addEventListener("ended", onEnd);
    a.addEventListener("play", onPlay);
    a.addEventListener("pause", onPause);
    return () => {
      a.removeEventListener("timeupdate", onTime);
      a.removeEventListener("loadedmetadata", onMeta);
      a.removeEventListener("ended", onEnd);
      a.removeEventListener("play", onPlay);
      a.removeEventListener("pause", onPause);
    };
  }, [onEnded, src]);

  const handleSeek = (v: number) => {
    const a = audioRef.current;
    if (!a) return;
    a.currentTime = v;
    setCurrent(v);
  };

  if (disabled) {
    return (
      <div
        className="flex w-64 max-w-full items-center gap-2 rounded-none border border-zinc-700/60 bg-zinc-900/60 px-2 py-1.5 opacity-50"
        title={disabledReason ?? "Turn on Audio to listen"}
        aria-disabled="true"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center">
          <Lock className="h-3.5 w-3.5 text-zinc-500" />
        </span>
        <span className="text-[11px] text-zinc-500">Audio locked</span>
        <audio ref={audioRef} preload="none" className="hidden" />
      </div>
    );
  }

  if (needsGeneration) {
    return (
      <div className="w-64 max-w-full">
        <button
          type="button"
          onClick={onGenerate}
          disabled={loading}
          className="flex w-full items-center gap-1.5 rounded-none border border-zinc-700/60 bg-zinc-900/60 px-2.5 py-1.5 text-[11px] text-zinc-300 hover:bg-zinc-700 hover:text-white disabled:cursor-wait disabled:opacity-60"
          aria-label="Generate audio"
          title="Generate audio"
        >
          <Volume2 className="h-3.5 w-3.5" />
          {loading ? "Generating…" : "Generate audio"}
        </button>
        <audio ref={audioRef} preload="none" className="hidden" />
      </div>
    );
  }

  const noSrc = !src;
  const playDisabled = loading || !canPlay;

  return (
    <div className="flex w-64 max-w-full items-center gap-2 rounded-none border border-zinc-700/60 bg-zinc-900/60 px-2 py-1.5">
      <button
        type="button"
        onClick={() => (isPlaying ? onPauseRequest() : onPlayRequest())}
        disabled={playDisabled}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white text-zinc-900 hover:bg-zinc-100 disabled:cursor-wait disabled:opacity-40"
        aria-label={isPlaying ? "Pause audio" : "Play audio"}
        title={isPlaying ? "Pause audio" : "Play audio"}
      >
        {isPlaying ? <Pause className="h-3 w-3" /> : <Play className="h-3 w-3" />}
      </button>
      <span className="shrink-0 text-[10px] tabular-nums text-zinc-400">{fmtTime(current)}</span>
      <input
        type="range"
        min={0}
        max={duration || 0}
        step={0.1}
        value={current}
        onChange={(e) => handleSeek(Number(e.target.value))}
        disabled={noSrc || loading}
        className="h-1 min-w-0 flex-1 cursor-pointer accent-white disabled:cursor-not-allowed disabled:opacity-30"
        aria-label="Seek"
      />
      <span className="shrink-0 text-[10px] tabular-nums text-zinc-500">
        {loading ? "…" : fmtTime(duration)}
      </span>
      <button
        type="button"
        onClick={onRegenerate}
        disabled={loading}
        className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-zinc-400 hover:bg-zinc-700 hover:text-white disabled:cursor-wait disabled:opacity-40"
        aria-label="Regenerate audio"
        title="Regenerate audio"
      >
        <RotateCw className="h-3 w-3" />
      </button>
      <audio ref={audioRef} preload="metadata" className="hidden" />
    </div>
  );
}
