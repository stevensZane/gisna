import { LogOut, Moon, Sun } from 'lucide-react';
import { cx } from '@/lib/format';
import { useA, useVk } from '@/context/AppContext';
import { Card } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

export function AdminOptions() {
  const { lang, theme, setLang, setTheme, logout, displayName } = useA();
  useVk('a_options');

  return (
    <Screen title="Options">
      <Card>
        <p className="font-extrabold">Compte administrateur</p>
        <p className="text-sm text-slate2 mt-1">{displayName}</p>
      </Card>
      <Card className="space-y-4">
        <h2 className="font-extrabold">Paramètres</h2>
        <div>
          <div className="text-sm font-bold mb-2">Langue</div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setLang('fr')} aria-pressed={lang === 'fr'} className={cx('h-12 rounded-xl border-2 font-bold', lang === 'fr' ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}>Français</button>
            <button onClick={() => setLang('wo')} aria-pressed={lang === 'wo'} className={cx('h-12 rounded-xl border-2 font-bold', lang === 'wo' ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}>Wolof</button>
          </div>
        </div>
        <div>
          <div className="text-sm font-bold mb-2">Apparence</div>
          <div className="grid grid-cols-2 gap-2">
            <button onClick={() => setTheme('light')} aria-pressed={theme === 'light'} className={cx('h-12 rounded-xl border-2 font-bold flex items-center justify-center gap-2', theme === 'light' ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}><Sun size={20} />Clair</button>
            <button onClick={() => setTheme('dark')} aria-pressed={theme === 'dark'} className={cx('h-12 rounded-xl border-2 font-bold flex items-center justify-center gap-2', theme === 'dark' ? 'border-baobab bg-baobab/5' : 'border-line bg-white')}><Moon size={20} />Sombre</button>
          </div>
        </div>
      </Card>
      <Card className="space-y-3">
        <h2 className="font-extrabold">Compte</h2>
        <button onClick={logout} className="w-full h-12 rounded-xl border border-coral/30 bg-coral/5 px-4 flex items-center gap-3 text-sm font-bold text-coral">
          <LogOut size={20} /><span className="flex-1 text-left">Se déconnecter</span>
        </button>
      </Card>
    </Screen>
  );
}

export default AdminOptions;
