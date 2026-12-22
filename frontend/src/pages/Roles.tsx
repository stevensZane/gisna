import { useEffect, useState } from 'react';
import { ArrowRight, BriefcaseBusiness, MapPin, SearchCheck, ShieldCheck, Store, UserRound, Users } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { completeOnboarding, readOnboarding, saveOnboardingStep, type OnboardingStep } from '@/lib/onboarding';
import { Btn, Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';
import { Logo } from '@/components/ui/Logo';

const SLIDES: { step: OnboardingStep; title: string; text: string }[] = [
  { step: 1, title: 'GISNA, retrouvez ce qui compte.', text: 'Déclarez une pièce trouvée, recherchez la vôtre, puis récupérez-la dans un Point Relais.' },
  { step: 2, title: 'Une communauté qui facilite les retrouvailles.', text: 'Citoyens et Points Relais se relaient. La mise en relation reste simple et protégée.' },
  { step: 3, title: 'Retrouvez vos objets en toute simplicité.', text: 'Quelques étapes suffisent. Vous suivez votre déclaration jusqu’à la remise de la pièce.' },
];

function SlideVisual({ step }: { step: OnboardingStep }) {
  if (step === 1) return (
    <div className="mx-auto grid h-36 w-36 place-items-center rounded-full bg-baobab/10">
      <Logo size={84} />
    </div>
  );
  if (step === 2) return (
    <div className="mx-auto flex h-36 items-center justify-center">
      <span className="grid h-24 w-24 place-items-center rounded-full bg-baobab text-white"><Users size={36} strokeWidth={1.6} /></span>
      <span className="-ml-4 grid h-24 w-24 place-items-center rounded-full border-4 border-sable bg-teranga text-ink"><Store size={34} strokeWidth={1.6} /></span>
    </div>
  );
  return (
    <div className="relative mx-auto grid h-36 w-36 place-items-center rounded-full bg-baobab text-white">
      <ShieldCheck size={52} strokeWidth={1.6} />
      <span className="absolute -right-1 -top-1 grid h-12 w-12 place-items-center rounded-full bg-teranga text-ink"><SearchCheck size={22} /></span>
      <span className="absolute -bottom-1 -left-1 grid h-12 w-12 place-items-center rounded-full bg-white text-baobab shadow-sm"><MapPin size={22} /></span>
    </div>
  );
}

function Intro({ step, onContinue, onSkip }: { step: OnboardingStep; onContinue: () => void; onSkip: () => void }) {
  const slide = SLIDES[step - 1];
  return (
    <Screen footer={<><Btn onClick={onContinue}>Continuer</Btn><button type="button" onClick={onSkip} className="min-h-11 text-sm font-semibold text-slate2">Passer</button></>}>
      <div key={step} className="flex min-h-full flex-col justify-center animate-fade">
        <div className="mb-8 flex items-center gap-2" role="group" aria-label={`Étape ${step} sur 3`}>
          {SLIDES.map((item) => <span key={item.step} className={`h-1.5 flex-1 rounded-full ${item.step <= step ? 'bg-baobab' : 'bg-line'}`} />)}
        </div>
        <SlideVisual step={step} />
        <h1 className="mt-8 text-center text-[26px] font-extrabold leading-tight">{slide.title}</h1>
        <p className="mt-3 text-center text-sm leading-relaxed text-slate2">{slide.text}</p>
      </div>
    </Screen>
  );
}

export function Roles() {
  const { continueWelcome, authed, roleCodes, selectWorkspace, isDemo } = useA();
  useVk('roles');
  const [intro, setIntro] = useState(readOnboarding);
  useEffect(() => {
    if (intro.completed) completeOnboarding();
    else saveOnboardingStep(intro.step);
  }, [intro.completed, intro.step]);
  const advanceIntro = () => {
    setIntro((current) => {
      if (current.completed || current.step >= 3) return { completed: true, step: 3 };
      return { completed: false, step: (current.step + 1) as OnboardingStep };
    });
  };
  const skipIntro = () => setIntro({ completed: true, step: 3 });
  if (!intro.completed) return <Intro step={intro.step} onContinue={advanceIntro} onSkip={skipIntro} />;
  const mixed = authed && roleCodes.includes('citizen') && (roleCodes.includes('relay_manager') || roleCodes.includes('relay_staff'));
  if (mixed) return <Screen title="Choisissez votre espace">
    <div className="pt-3 text-center"><h1 className="text-xl font-extrabold">Comment souhaitez-vous utiliser GISNA aujourd’hui ?</h1><p className="mt-2 text-sm text-slate2">{isDemo ? 'Mode démonstration local : aucune donnée ne sera envoyée au backend.' : 'Votre compte possède les deux espaces.'}</p></div>
    <button type="button" onClick={() => selectWorkspace('cit')} className="w-full text-left"><Card className="flex items-start gap-3 border-2 border-line hover:border-baobab"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-baobab/10 text-baobab"><UserRound size={22} /></span><span><strong className="block">Espace citoyen</strong><span className="mt-1 block text-sm text-slate2">Déclarer ou rechercher une pièce, suivre vos demandes et consulter vos Points Teranga.</span></span></Card></button>
    <button type="button" onClick={() => selectWorkspace('shop')} className="w-full text-left"><Card className="flex items-start gap-3 border-2 border-line hover:border-baobab"><span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-teranga/15 text-teranga"><BriefcaseBusiness size={22} /></span><span><strong className="block">Espace Point Relais</strong><span className="mt-1 block text-sm text-slate2">Enregistrer une pièce reçue, gérer le stock et restituer une pièce.</span></span></Card></button>
  </Screen>;
  return <Screen>
    <div className="pt-6 text-center"><img src="/gisna-logo.png" width="88" height="88" className="mx-auto mb-4 object-contain" alt="GISNA" /><h1 className="text-[26px] font-extrabold leading-tight">Bienvenue sur GISNA</h1><p className="mt-2 text-sm text-slate2">Connectez-vous pour accéder aux services disponibles pour votre compte.</p></div>
    <Btn icon={UserRound} onClick={continueWelcome}>{authed ? 'Continuer vers mon espace' : 'Continuer'}</Btn>
    <a className="inline-flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-slate2" href="/admin/connexion">Accès administrateur <ArrowRight size={16} /></a>
  </Screen>;
}

export default Roles;