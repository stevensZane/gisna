import type { ScreenKey } from '@/types';
import { useState } from 'react';
import { Loader2, Package, ScanLine, ShieldCheck } from 'lucide-react';
import { cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Btn } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function ShopScan() {
  const { t, go } = useA(); useVk('shopScan');
  const [busy, setBusy] = useState<ScreenKey | null>(null);
  const sim = (to: ScreenKey) => { setBusy(to); setTimeout(() => go(to), 1000); };
  return (
    <Screen title={t('scanBtn')} onBack={() => go('shopHome')}>
      <div className="relative h-72 rounded-3xl bg-ink overflow-hidden grid place-items-center">
        <ScanLine size={90} className="text-white/25" />
        {['top-4 left-4 border-t-4 border-l-4 rounded-tl-2xl', 'top-4 right-4 border-t-4 border-r-4 rounded-tr-2xl', 'bottom-4 left-4 border-b-4 border-l-4 rounded-bl-2xl', 'bottom-4 right-4 border-b-4 border-r-4 rounded-br-2xl'].map((c) => <i key={c} className={cx('absolute h-12 w-12 border-teranga', c)} />)}
        <i className="absolute left-6 right-6 h-0.5 bg-teranga shadow-scan animate-scan" />
        {busy && <div className="absolute inset-0 bg-ink/80 grid place-items-center text-white font-bold gap-2"><Loader2 className="animate-spin" size={36} /><span>{t('reading')}</span></div>}
      </div>
      <p className="text-center text-slate2 text-sm">{t('scanHint')}</p>
      <Btn v="outline" icon={Package} disabled={!!busy} onClick={() => sim('shopA')}>{t('simEnv')}</Btn>
      <Btn v="gold" icon={ShieldCheck} disabled={!!busy} onClick={() => sim('shopB')}>{t('simPass')}</Btn>
    </Screen>
  );
}

export default ShopScan;
