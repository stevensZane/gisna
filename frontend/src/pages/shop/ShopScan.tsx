import { ArrowDownToLine, ArrowUpFromLine, ScanLine } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function ShopScan() {
  const { t, go } = useA();
  useVk('shopScan');

  return (
    <Screen title={t('shopOperations')} onBack={() => go('shopHome')}>
      <div className="rounded-2xl bg-baobab/5 p-4 flex gap-3 items-start">
        <ScanLine size={22} className="text-baobab shrink-0 mt-0.5" />
        <p className="text-sm text-slate2">{t('shopOperationsHint')}</p>
      </div>
      <button onClick={() => go('shopA')} className="w-full text-left">
        <Card className="flex items-center gap-4 border-2 border-line hover:border-baobab active:scale-[.99] transition">
          <span className="h-12 w-12 shrink-0 rounded-xl bg-baobab text-white grid place-items-center"><ArrowDownToLine size={24} /></span>
          <span className="flex-1"><span className="block font-extrabold">{t('shopReceiveTitle')}</span><span className="block text-sm text-slate2 mt-1">{t('shopReceiveHint')}</span></span>
        </Card>
      </button>
      <button onClick={() => go('shopB')} className="w-full text-left">
        <Card className="flex items-center gap-4 border-2 border-line hover:border-teranga active:scale-[.99] transition">
          <span className="h-12 w-12 shrink-0 rounded-xl bg-teranga text-ink grid place-items-center"><ArrowUpFromLine size={24} /></span>
          <span className="flex-1"><span className="block font-extrabold">{t('shopReturnTitle')}</span><span className="block text-sm text-slate2 mt-1">{t('shopReturnHint')}</span></span>
        </Card>
      </button>
    </Screen>
  );
}

export default ShopScan;
