import { useState } from 'react';
import { KeyRound, ShieldCheck } from 'lucide-react';
import { useA, useVk } from '@/context/AppContext';
import { Btn, Label } from '@/components/ui/kit';
import { Screen } from '@/components/ui/Screen';

const DEMO_ADMIN_PIN = '123457';

export function AdminLogin() {
  const { onAdminAuth } = useA();
  useVk('adminLogin');
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const submit = () => {
    setError('');
    if (pin === DEMO_ADMIN_PIN) {
      onAdminAuth();
    } else {
      setError('PIN incorrect. Pour cette démo, utilisez le PIN de test.');
    }
  };

  return (
    <Screen title="Accès réservé" footer={<Btn icon={KeyRound} disabled={!pin} onClick={submit}>Se connecter</Btn>}>
      <div className="pt-8 text-center space-y-3">
        <span className="mx-auto h-16 w-16 rounded-2xl bg-baobab text-white grid place-items-center"><ShieldCheck size={32} /></span>
        <p className="font-bold text-slate2">Connexion administrateur</p>
      </div>
      <div>
        <Label htmlFor="admin-pin">Code PIN</Label>
        <input
          id="admin-pin"
          className="fld text-center tracking-[0.35em]"
          type="password"
          inputMode="numeric"
          autoComplete="current-password"
          maxLength={12}
          value={pin}
          onChange={(event) => { setPin(event.target.value.replace(/\D/g, '')); setError(''); }}
          onKeyDown={(event) => { if (event.key === 'Enter' && pin) submit(); }}
          aria-invalid={!!error}
          aria-describedby={error ? 'admin-login-error' : undefined}
        />
      </div>
      {error && <p id="admin-login-error" role="alert" className="text-sm font-semibold text-coral">{error}</p>}
      <p className="text-xs text-slate2">Connexion de démonstration — PIN de test : 123457</p>
    </Screen>
  );
}

export default AdminLogin;
