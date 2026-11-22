import { ChevronRight, MapPin, Package, SearchCheck, ShieldCheck, Store } from 'lucide-react';
import { N } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function HomeScreen() {
  const { t, start, count, openMap } = useA(); useVk('home');
  return (
    <Screen>
      <div className="pt-1"><p className="text-sm font-semibold text-slate2">{t('hello')}</p><h1 className="text-[26px] font-extrabold tracking-tight leading-tight mt-0.5">{t('homeQ')}</h1></div>
      <button onClick={() => start('owner')} className="relative w-full text-left rounded-3xl bg-baobab text-white p-6 min-h-[172px] flex flex-col justify-between active:scale-[.98] transition">
        <span className="h-14 w-14 rounded-2xl bg-white/15 grid place-items-center"><SearchCheck size={30} /></span>
        <span><span className="block text-2xl font-extrabold">{t('lost')}</span><span className="block text-white/85 text-sm mt-1">{t('lostSub')}</span></span>
        <ChevronRight size={28} className="absolute right-5 top-1/2 -translate-y-1/2 text-white/70" />
      </button>
      <button onClick={() => start('finder')} className="relative w-full text-left rounded-3xl bg-white border-2 border-teranga p-6 min-h-[172px] flex flex-col justify-between active:scale-[.98] transition">
        <span className="h-14 w-14 rounded-2xl bg-teranga/15 text-ink grid place-items-center"><Package size={30} /></span>
        <span><span className="block text-2xl font-extrabold">{t('found')}</span><span className="block text-slate2 text-sm mt-1">{t('foundSub')}</span></span>
        <ChevronRight size={28} className="absolute right-5 top-1/2 -translate-y-1/2 text-teranga" />
      </button>
      <Card className="flex items-center gap-4">
        <span className="h-12 w-12 shrink-0 rounded-full bg-baobab/10 text-baobab grid place-items-center"><ShieldCheck size={26} /></span>
        <div><p className="font-bold leading-snug">{t('trust', N(count))}</p><p className="text-xs text-slate2 mt-1 flex items-start gap-1.5"><Store size={14} className="mt-0.5 shrink-0" />{t('partner')}</p></div>
      </Card>
      <button onClick={() => openMap(1)} className="w-full h-14 rounded-2xl bg-white border border-line px-4 flex items-center gap-3 font-bold active:scale-[.98] transition"><MapPin size={22} className="text-baobab" /><span className="flex-1 text-left">{t('seeMap')}</span><ChevronRight size={20} className="text-slate2" /></button>
    </Screen>
  );
}

export default HomeScreen;
