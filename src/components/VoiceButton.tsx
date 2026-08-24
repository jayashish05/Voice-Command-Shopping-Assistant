import { Mic } from 'lucide-react';

interface VoiceButtonProps {
  onClick: () => void;
  compact?: boolean;
  label?: string;
}

export function VoiceButton({ onClick, compact = false, label = 'Tap to speak' }: VoiceButtonProps) {
  return (
    <div className={`voice-button-wrap ${compact ? 'compact' : ''}`}>
      <button className="voice-button" onClick={onClick} aria-label={label}>
        <span className="voice-pulse pulse-one" />
        <span className="voice-pulse pulse-two" />
        <span className="voice-button-core"><Mic size={compact ? 22 : 30} strokeWidth={2.2} /></span>
      </button>
      {!compact && <span className="voice-button-label">{label}</span>}
    </div>
  );
}
