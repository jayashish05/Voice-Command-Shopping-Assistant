import { useState } from 'react';
import { ArrowRight, Check, Mic2, Search, Sparkles } from 'lucide-react';

interface OnboardingProps {
  onComplete: () => void;
}

const steps = [
  { icon: Mic2, title: 'Your shopping list, powered by your voice.', body: 'Add items, search products, and manage your list without typing a single word.' },
  { icon: Search, title: 'Find exactly what you need.', body: 'Search by voice for brands, sizes, or prices — then compare simple alternatives.' },
  { icon: Sparkles, title: 'A little help before you ask.', body: 'VoiceCart learns your rhythm and surfaces seasonal picks, deals, and reorders.' },
];

export function Onboarding({ onComplete }: OnboardingProps) {
  const [step, setStep] = useState(0);
  const active = steps[step];
  const Icon = active.icon;
  return (
    <main className="onboarding-shell">
      <button className="skip-button" onClick={onComplete}>Skip</button>
      <section className="onboarding-card">
        <div className="onboarding-hero"><span className="onboarding-orbit orbit-a" /><span className="onboarding-orbit orbit-b" /><span className="onboarding-icon"><Icon size={42} strokeWidth={1.7} /></span></div>
        <span className="eyebrow">STEP {step + 1} OF 3</span>
        <h1>{active.title}</h1>
        <p>{active.body}</p>
        <div className="step-dots">{steps.map((_, index) => <span key={index} className={index === step ? 'active' : ''} />)}</div>
        <button className="primary-button onboarding-continue" onClick={() => step < steps.length - 1 ? setStep((value) => value + 1) : onComplete()}>{step < steps.length - 1 ? 'Continue' : 'Start shopping'} {step < steps.length - 1 ? <ArrowRight size={17} /> : <Check size={17} />}</button>
      </section>
    </main>
  );
}
