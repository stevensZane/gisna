import { useState } from 'react';
import { ChevronDown, Globe2, Moon, Sun } from 'lucide-react';
import { cx } from '@/lib/format';
import { useA } from '@/context/AppContext';
import { Card } from '@/components/ui/kit';

export function Preferences() {
  const { lang, theme, setLang, setTheme } = useA();
  const [open, setOpen] = useState<'language' | 'appearance' | null>(null);

  return (
    <Card className="py-1">
      <button onClick={() => setOpen(open === 'language' ? null : 'language')} aria-expanded={open === 'language'} className="w-full min-h-12 flex items-center gap-3 text-left text-sm">
        <Globe2 size={18} className="text-baobab" />
        <span className="flex-1 font-semibold">Langue</span>
        <span className="text-slate2">{lang === 'fr' ? 'Français' : 'Wolof'}</span>
        <ChevronDown size={17} className={cx('text-slate2 transition-transform', open === 'language' && 'rotate-180')} />
      </button>
      {open === 'language' && <div className="grid grid-cols-2 gap-2 pb-3 pl-8">
        <button onClick={() => setLang('fr')} aria-pressed={lang === 'fr'} className={cx('h-10 rounded-lg border text-sm font-semibold', lang === 'fr' ? 'border-baobab bg-baobab/5 text-baobab' : 'border-line bg-white text-slate2')}>Français</button>
        <button onClick={() => setLang('wo')} aria-pressed={lang === 'wo'} className={cx('h-10 rounded-lg border text-sm font-semibold', lang === 'wo' ? 'border-baobab bg-baobab/5 text-baobab' : 'border-line bg-white text-slate2')}>Wolof</button>
      </div>}
      <button onClick={() => setOpen(open === 'appearance' ? null : 'appearance')} aria-expanded={open === 'appearance'} className="w-full min-h-12 flex items-center gap-3 text-left text-sm border-t border-line">
        {theme === 'light' ? <Sun size={18} className="text-baobab" /> : <Moon size={18} className="text-baobab" />}
        <span className="flex-1 font-semibold">Apparence</span>
        <span className="text-slate2">{theme === 'light' ? 'Clair' : 'Sombre'}</span>
        <ChevronDown size={17} className={cx('text-slate2 transition-transform', open === 'appearance' && 'rotate-180')} />
      </button>
      {open === 'appearance' && <div className="grid grid-cols-2 gap-2 pb-3 pl-8">
        <button onClick={() => setTheme('light')} aria-pressed={theme === 'light'} className={cx('h-10 rounded-lg border text-sm font-semibold flex items-center justify-center gap-2', theme === 'light' ? 'border-baobab bg-baobab/5 text-baobab' : 'border-line bg-white text-slate2')}><Sun size={16} />Clair</button>
        <button onClick={() => setTheme('dark')} aria-pressed={theme === 'dark'} className={cx('h-10 rounded-lg border text-sm font-semibold flex items-center justify-center gap-2', theme === 'dark' ? 'border-baobab bg-baobab/5 text-baobab' : 'border-line bg-white text-slate2')}><Moon size={16} />Sombre</button>
      </div>}
    </Card>
  );
}
