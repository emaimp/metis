import { Mic, Volume2, VolumeX } from "lucide-react";

interface Props {
  disabled?: boolean;
  isTtsEnabled: boolean;
  voiceLabel: string;
  voiceFull: string;
  onTtsToggle?: () => void;
  onVoiceOpen?: () => void;
}

export default function ChatVoiceGroup({
  disabled,
  isTtsEnabled,
  voiceLabel,
  voiceFull,
  onTtsToggle,
  onVoiceOpen,
}: Props) {
  return (
    <div
      role="group"
      aria-label="Agent voice"
      className="flex h-8 items-center overflow-hidden rounded-none border border-zinc-700 bg-transparent"
    >
      <button
        type="button"
        onClick={onTtsToggle}
        disabled={disabled}
        className={`flex h-full items-center px-2.5 transition-colors disabled:opacity-30 ${
          isTtsEnabled ? "bg-white text-zinc-900 hover:bg-zinc-100" : "bg-transparent text-zinc-300 hover:bg-zinc-700 hover:text-white"
        }`}
        aria-label={isTtsEnabled ? "Disable agent voice" : "Enable agent voice"}
        aria-pressed={isTtsEnabled}
        title={isTtsEnabled ? "Audio ON — replies include audio" : "Audio OFF — players locked"}
      >
        {isTtsEnabled ? <Volume2 className="h-3.5 w-3.5 shrink-0" /> : <VolumeX className="h-3.5 w-3.5 shrink-0" />}
      </button>
      {isTtsEnabled && (
        <>
          <div className="h-full w-px shrink-0 bg-zinc-700" aria-hidden="true" />
          <button
            type="button"
            onClick={onVoiceOpen}
            disabled={disabled}
            className="flex h-full items-center gap-1 px-2.5 text-xs text-zinc-300 hover:bg-zinc-700 hover:text-white disabled:opacity-30"
            aria-label="Voice settings"
            title={voiceFull}
          >
            <Mic className="h-3.5 w-3.5 shrink-0" />
            <span className="max-w-[80px] truncate capitalize">{voiceLabel}</span>
          </button>
        </>
      )}
    </div>
  );
}
