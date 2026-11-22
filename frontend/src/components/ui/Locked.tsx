import type { ScreenKey } from '@/types';
import { Lock, Smartphone } from 'lucide-react';
import { useA } from '@/context/AppContext';
import { Btn, Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export const Locked = ({ to }: { to: ScreenKey }) => {
  const { t, start } = useA();
  return (
    <Screen title={null}>
      <Card className="mt-10 text-center py-10 space-y-4">
        <div className="mx-auto h-16 w-16 rounded-full bg-baobab/10 text-baobab grid place-items-center"><Lock size={30} /></div>
        <div><h2 className="text-lg font-extrabold">{t('lockT')}</h2><p className="text-slate2 text-sm mt-1">{t('lockS')}</p></div>
        <Btn icon={Smartphone} onClick={() => start(to)}>{t('login')}</Btn>
      </Card>
    </Screen>
  );
};
