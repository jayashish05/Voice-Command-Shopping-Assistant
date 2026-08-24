import { useEffect, useRef, useState, type FormEvent } from 'react';
import { ArrowUpRight, Check, ChevronLeft, Keyboard, LoaderCircle, Mic, RotateCcw, Sparkles, X } from 'lucide-react';
import { productById } from '../data/productData';
import { recipeById } from '../data/recipeData';
import { isRecipeRequestText, parseVoiceCommands } from '../services/voiceParser';
import { AiProviderError, aiInsightsEnabled, requestAiVoiceIntents } from '../services/aiInsights';
import { isSpeechRecognitionSupported, startRecognition, type RecognitionCallbacks } from '../services/speechRecognition';
import type { LocaleCode, VoiceIntent, VoiceIntentBatch, VoicePhase } from '../types';

interface VoiceOverlayProps {
  locale: LocaleCode;
  onClose: () => void;
  onConfirm: (intents: VoiceIntentBatch) => void;
}

function intentSummary(intent: VoiceIntent) {
  if (intent.type === 'add') return `Add ${intent.quantity > 1 ? `${intent.quantity} ` : ''}${intent.itemName}`;
  if (intent.type === 'addRecipe') return `Add ingredients for ${intent.recipeName}`;
  if (intent.type === 'remove') return `Remove ${intent.itemName}`;
  if (intent.type === 'updateQuantity') return `Set ${intent.itemName} to ${intent.quantity}${intent.unit ? ` ${intent.unit}` : ''}`;
  if (intent.type === 'complete') return `Mark ${intent.itemName} as complete`;
  if (intent.type === 'search') return `Find ${intent.filters.query || 'products'}${intent.filters.maxPrice ? ` under $${intent.filters.maxPrice}` : ''}`;
  if (intent.type === 'undo') return 'Undo the last action';
  return 'I need a little more detail';
}

function batchSummary(intents: VoiceIntentBatch) {
  const actionable = intents.filter((intent) => intent.type !== 'unknown');
  if (actionable.length === 1) return intentSummary(actionable[0]);
  return `${actionable.length} items ready to apply`;
}

function intentLines(intent: VoiceIntent) {
  if (intent.type !== 'addRecipe') return [intentSummary(intent)];
  const recipe = recipeById.get(intent.recipeId);
  if (!recipe) return [intentSummary(intent)];
  const grouped = new Map<string, { name: string; quantity: number; unit?: string }>();
  recipe.ingredients.forEach((ingredient) => {
    const product = ingredient.productId ? productById.get(ingredient.productId) : undefined;
    const name = product?.name ?? ingredient.name ?? 'ingredient';
    const key = ingredient.productId ?? name.toLocaleLowerCase();
    const existing = grouped.get(key);
    grouped.set(key, existing
      ? { ...existing, quantity: existing.quantity + ingredient.quantity }
      : { name, quantity: ingredient.quantity, unit: ingredient.unit });
  });
  return [...grouped.values()].map((ingredient) => `Add ${ingredient.quantity > 1 ? `${ingredient.quantity} ` : ''}${ingredient.name}`);
}

export function VoiceOverlay({ locale, onClose, onConfirm }: VoiceOverlayProps) {
  const [phase, setPhase] = useState<VoicePhase>('listening');
  const [transcript, setTranscript] = useState('');
  const [intents, setIntents] = useState<VoiceIntentBatch>([]);
  const [error, setError] = useState('');
  const [typedCommand, setTypedCommand] = useState('');
  const controller = useRef<{ stop: () => void; abort: () => void } | null>(null);
  const interpretationId = useRef(0);

  const interpret = (value: string) => {
    setTranscript(value);
    setPhase('processing');
    const requestId = interpretationId.current + 1;
    interpretationId.current = requestId;
    window.setTimeout(() => {
      void (async () => {
        try {
          let nextIntents = parseVoiceCommands(value, locale);
          if (nextIntents.every((nextIntent) => nextIntent.type === 'unknown') && (aiInsightsEnabled() || isRecipeRequestText(value))) {
            const aiIntents = await requestAiVoiceIntents(value, locale);
            if (aiIntents.length > 0) nextIntents = aiIntents;
          }
          if (interpretationId.current !== requestId) return;
          const actionable = nextIntents.filter((nextIntent) => nextIntent.type !== 'unknown');
          setIntents(nextIntents);
          setPhase(actionable.length === 0 ? 'error' : 'confirmation');
          if (actionable.length === 0) setError('Try saying “Add 2 apples, 1 milk, and 2 tomatoes.”');
        } catch (interpretationError) {
          if (interpretationId.current !== requestId) return;
          setIntents([]);
          setError(interpretationError instanceof AiProviderError ? interpretationError.message : 'Gemini could not process that recipe right now.');
          setPhase('error');
        }
      })();
    }, 480);
  };

  useEffect(() => {
    if (!isSpeechRecognitionSupported()) {
      setError('Voice recognition is not supported in this browser. You can type below.');
      setPhase('error');
      return;
    }
    const callbacks: RecognitionCallbacks = {
      onStart: () => setPhase('listening'),
      onTranscript: (value, isFinal) => { setTranscript(value); if (isFinal) interpret(value); },
      onError: (message) => { setError(message); setPhase('error'); },
      onEnd: () => undefined,
    };
    try {
      controller.current = startRecognition(locale, callbacks);
    } catch (recognitionError) {
      setError(recognitionError instanceof Error ? recognitionError.message : 'Voice recognition is unavailable.');
      setPhase('error');
    }
    return () => controller.current?.abort();
  }, [locale]);

  const retry = () => {
    setError(''); setIntents([]); setTranscript(''); setPhase('listening');
    try { controller.current = startRecognition(locale, { onStart: () => setPhase('listening'), onTranscript: (value, isFinal) => { setTranscript(value); if (isFinal) interpret(value); }, onError: (message) => { setError(message); setPhase('error'); }, onEnd: () => undefined }); } catch { setError('Voice recognition is unavailable.'); setPhase('error'); }
  };

  const submitTyped = (event: FormEvent) => { event.preventDefault(); if (typedCommand.trim()) interpret(typedCommand.trim()); };
  const confirm = () => {
    const actionable = intents.filter((intent) => intent.type !== 'unknown');
    if (actionable.length > 0) { onConfirm(actionable); onClose(); }
  };

  return (
    <div className="voice-overlay" role="dialog" aria-modal="true" aria-label="Voice command">
      <div className="overlay-topbar"><button onClick={onClose} aria-label="Close voice assistant"><ChevronLeft size={22} /></button><span>Voice assistant</span><button onClick={onClose} aria-label="Close"><X size={19} /></button></div>
      <div className="voice-overlay-content">
        <div className={`overlay-orb phase-${phase}`}><span className="orb-ring ring-a" /><span className="orb-ring ring-b" /><span className="orb-core">{phase === 'processing' ? <LoaderCircle className="spin" size={30} /> : phase === 'confirmation' ? <Check size={32} /> : <Mic size={32} />}</span></div>
        <span className="eyebrow">{phase === 'listening' ? 'LISTENING' : phase === 'processing' ? 'UNDERSTANDING' : phase === 'confirmation' ? 'READY TO APPLY' : 'TRY AGAIN'}</span>
        <h2>{phase === 'listening' ? 'What do you need?' : phase === 'processing' ? 'Making sense of that…' : phase === 'confirmation' ? 'Does this look right?' : 'Let’s try that another way'}</h2>
        <p className="overlay-helper">{phase === 'listening' ? 'Say one item or a complete list with quantities.' : phase === 'processing' ? 'Checking every item, quantity, and list action.' : phase === 'confirmation' ? 'Review every item before applying the batch.' : error}</p>

        <div className="transcript-card"><span className="transcript-label">LIVE TRANSCRIPT</span><p>{transcript || 'Start speaking…'}</p>{phase === 'listening' && <span className="typing-caret" />}</div>

        {phase === 'processing' && <div className="processing-line"><span /><span /><span /></div>}
        {phase === 'confirmation' && intents.length > 0 && <div className="intent-card"><div className="intent-icon"><Sparkles size={18} /></div><div><span className="transcript-label">INTERPRETED COMMAND</span><strong>{batchSummary(intents)}</strong><div className="intent-list">{intents.filter((intent) => intent.type !== 'unknown').flatMap((intent, intentIndex) => intentLines(intent).map((line, lineIndex) => <span className="intent-line" key={`${intent.type}-${intent.rawTranscript}-${intentIndex}-${lineIndex}`}><Check size={13} />{line}</span>))}</div></div><ArrowUpRight size={18} /></div>}
        {phase === 'error' && <div className="typed-fallback"><Keyboard size={17} /><form onSubmit={submitTyped}><input value={typedCommand} onChange={(event) => setTypedCommand(event.target.value)} placeholder="Type a command instead…" aria-label="Type a command" /><button type="submit">Go</button></form></div>}
        {phase === 'confirmation' && <button className="primary-button overlay-confirm" onClick={confirm}>Apply to my list <Check size={17} /></button>}
        {phase === 'confirmation' && <button className="text-button" onClick={retry}><RotateCcw size={15} /> Try again</button>}
        {phase === 'error' && <button className="secondary-button" onClick={retry}><Mic size={16} /> Try voice again</button>}
        {phase === 'listening' && <div className="command-examples"><span>Try saying</span><button onClick={() => interpret('Add 2 apples, one milk, and 2 tomatoes')}>“Add apples, milk, and tomatoes”</button><button onClick={() => interpret('I want to make an omelette')}>“I want to make an omelette”</button></div>}
      </div>
    </div>
  );
}
