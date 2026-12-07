import { ChevronRight, MapPin, Package, SearchCheck, ShieldCheck, Store } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function HomeScreen() {
  const { t, start, openMap, relays } = useA(); useVk('home');
  return (
    <Screen>
      <div className="pt-1"><p className="text-sm font-medium text-slate2">{t('hello')}</p><h1 className="text-[24px] font-semibold tracking-tight leading-tight mt-1">{t('homeQ')}</h1></div>
      <button onClick={() => start('owner')} className="relative w-full text-left rounded-3xl bg-baobab text-white p-5 min-h-[150px] flex flex-col justify-between active:brightness-95 transition">
        <span className="h-11 w-11 rounded-xl bg-white/12 grid place-items-center"><SearchCheck size={24} strokeWidth={1.8} /></span>
        <span><span className="block text-[21px] font-semibold">{t('lost')}</span><span className="block text-white/80 text-sm mt-1">{t('lostSub')}</span></span>
        <ChevronRight size={22} className="absolute right-4 top-1/2 -translate-y-1/2 text-white/70" />
      </button>
      <button onClick={() => start('finder')} className="relative w-full text-left rounded-3xl bg-white border border-line p-5 min-h-[150px] flex flex-col justify-between active:bg-slate-50 transition">
        <span className="h-11 w-11 rounded-xl bg-teranga/15 text-ink grid place-items-center"><Package size={24} strokeWidth={1.8} /></span>
        <span><span className="block text-[21px] font-semibold">{t('found')}</span><span className="block text-slate2 text-sm mt-1">{t('foundSub')}</span></span>
        <ChevronRight size={22} className="absolute right-4 top-1/2 -translate-y-1/2 text-teranga" />
      </button>
      <button onClick={() => start('shopApply')} className="w-full min-h-14 rounded-2xl border border-line bg-white px-4 flex items-center gap-3 text-left font-semibold active:bg-slate-50 transition">
        <Store size={21} className="text-baobab" /><span className="flex-1">Devenir Point Relais</span><ChevronRight size={20} className="text-slate2" />
      </button>
      <Card className="flex items-center gap-4">
        <span className="h-12 w-12 shrink-0 rounded-full bg-baobab/10 text-baobab grid place-items-center"><ShieldCheck size={26} /></span>
        <div><p className="font-bold leading-snug">{relays.filter((relay) => relay.st === 'ok').length} Points Relais actifs</p><p className="text-xs text-slate2 mt-1 flex items-start gap-1.5"><Store size={14} className="mt-0.5 shrink-0" />{t('partner')}</p></div>
      </Card>
      <button onClick={() => openMap(1)} className="w-full h-14 rounded-2xl bg-white border border-line px-4 flex items-center gap-3 font-bold active:scale-[.98] transition"><MapPin size={22} className="text-baobab" /><span className="flex-1 text-left">{t('seeMap')}</span><ChevronRight size={20} className="text-slate2" /></button>
    </Screen>
  );
}

export default HomeScreen;
