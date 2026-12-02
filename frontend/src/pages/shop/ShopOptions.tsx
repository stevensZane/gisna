import { Globe2, LogOut, MapPin, Moon, Sun, UserRound } from 'lucide-react';
import { cx } from '@/lib/format';
import { RELAYS } from '@/data/relays';
import { useA, useVk } from '@/context/AppContext';
import { Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function ShopOptions() {
  const { lang, theme, setLang, setTheme, logout, displayName, phone, relays } = useA();
  useVk('shopOptions');
  const relay = relays.find((item) => item.ownerPhone
    ? item.ownerPhone.replace(/\D/g, '') === phone.replace(/\D/g, '')
    : item.mgr === displayName) || RELAYS[1];

  return (
    <Screen title="Paramètres">
      <div className="flex items-center gap-3 py-1">
        <span className="h-12 w-12 shrink-0 rounded-full bg-baobab/10 text-baobab grid place-items-center"><UserRound size={22} strokeWidth={1.8} /></span>
        <div className="min-w-0">
          <p className="font-semibold truncate">{displayName}</p>
          <p className="text-sm text-slate2">+221 {phone}</p>
        </div>
      </div>

      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-slate2">Point Relais</h2>
        <Card className="flex items-start gap-3">
          <span className="h-10 w-10 shrink-0 rounded-xl bg-baobab/10 text-baobab grid place-items-center"><MapPin size={19} strokeWidth={1.8} /></span>
          <div className="min-w-0">
            <p className="font-semibold">{relay.name}</p>
            <p className="text-sm text-slate2 mt-0.5">{relay.addr}</p>
            <p className="text-sm text-slate2 mt-1">{relay.hours}</p>
          </div>
        </Card>
      </section>

      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-slate2">Préférences</h2>
        <Card className="space-y-4">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-semibold mb-2.5"><Globe2 size={17} className="text-baobab" />Langue</h3>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setLang('fr')} aria-pressed={lang === 'fr'} className={cx('h-10 rounded-lg border text-sm font-medium transition-colors', lang === 'fr' ? 'border-baobab bg-baobab/5 text-baobab' : 'border-line bg-white text-slate2')}>Français</button>
              <button onClick={() => setLang('wo')} aria-pressed={lang === 'wo'} className={cx('h-10 rounded-lg border text-sm font-medium transition-colors', lang === 'wo' ? 'border-baobab bg-baobab/5 text-baobab' : 'border-line bg-white text-slate2')}>Wolof</button>
            </div>
          </div>
          <div className="border-t border-line pt-4">
            <h3 className="flex items-center gap-2 text-sm font-semibold mb-2.5"><Sun size={17} className="text-baobab" />Apparence</h3>
            <div className="grid grid-cols-2 gap-2">
              <button onClick={() => setTheme('light')} aria-pressed={theme === 'light'} className={cx('h-10 rounded-lg border text-sm font-medium flex items-center justify-center gap-2 transition-colors', theme === 'light' ? 'border-baobab bg-baobab/5 text-baobab' : 'border-line bg-white text-slate2')}><Sun size={16} />Clair</button>
              <button onClick={() => setTheme('dark')} aria-pressed={theme === 'dark'} className={cx('h-10 rounded-lg border text-sm font-medium flex items-center justify-center gap-2 transition-colors', theme === 'dark' ? 'border-baobab bg-baobab/5 text-baobab' : 'border-line bg-white text-slate2')}><Moon size={16} />Sombre</button>
            </div>
          </div>
        </Card>
      </section>

      <section className="space-y-2.5">
        <h2 className="px-1 text-xs font-semibold uppercase tracking-wide text-slate2">Compte</h2>
        <Card className="py-1.5">
          <button onClick={logout} className="w-full h-11 flex items-center gap-3 px-1 text-sm font-medium text-coral">
            <LogOut size={18} strokeWidth={1.8} /><span>Se déconnecter</span>
          </button>
        </Card>
      </section>
    </Screen>
  );
}

export default ShopOptions;
