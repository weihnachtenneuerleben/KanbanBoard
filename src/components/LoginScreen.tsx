import { useState } from 'react';
import { KanbanSquare } from 'lucide-react';
import { useBoardStore } from '../store/useBoardStore';

export default function LoginScreen() {
  const { signIn, resetPassword } = useBoardStore();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setInfo(null);
    const message = await signIn(email, password);
    setBusy(false);
    if (message) setError('Anmeldung fehlgeschlagen. E-Mail oder Passwort prüfen.');
  };

  const handleForgotPassword = async () => {
    if (!email) {
      setError('Bitte zuerst die E-Mail-Adresse eingeben.');
      return;
    }
    setError(null);
    const message = await resetPassword(email);
    if (message) setError(message);
    else setInfo(`Passwort-Reset-Mail an ${email} verschickt.`);
  };

  return (
    <div className="flex items-center justify-center h-screen bg-gray-50 px-4">
      <div className="w-full max-w-sm bg-white rounded-lg shadow-sm border border-gray-200 p-6 sm:p-8">
        <div className="flex items-center gap-2 mb-6">
          <KanbanSquare className="w-8 h-8 text-blue-600" />
          <h1 className="text-xl font-bold text-gray-800">Social Media Board</h1>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">E-Mail</label>
            <input
              type="email"
              value={email}
              onChange={e => setEmail(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              autoFocus
              required
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">Passwort</label>
            <input
              type="password"
              value={password}
              onChange={e => setPassword(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              required
            />
          </div>

          {error && <p className="text-sm text-red-600">{error}</p>}
          {info && <p className="text-sm text-green-600">{info}</p>}

          <button
            type="submit"
            disabled={busy}
            className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300"
          >
            {busy ? 'Anmelden…' : 'Anmelden'}
          </button>
        </form>

        <button
          onClick={handleForgotPassword}
          className="mt-4 text-sm text-blue-600 hover:underline"
        >
          Passwort vergessen / neu setzen
        </button>

        <p className="mt-6 text-xs text-gray-500">
          Kein Konto? Neue Mitglieder werden von einem Admin per E-Mail eingeladen.
        </p>
      </div>
    </div>
  );
}

// Wird gezeigt, wenn der Nutzer über einen Passwort-Reset-/Invite-Link kommt
export function SetPasswordScreen() {
  const { updatePassword } = useBoardStore();
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (password.length < 8) {
      setError('Mindestens 8 Zeichen.');
      return;
    }
    setBusy(true);
    const message = await updatePassword(password);
    setBusy(false);
    if (message) setError(message);
  };

  return (
    <div className="flex items-center justify-center h-screen bg-gray-50 px-4">
      <div className="w-full max-w-sm bg-white rounded-lg shadow-sm border border-gray-200 p-6 sm:p-8">
        <h1 className="text-xl font-bold text-gray-800 mb-2">Neues Passwort setzen</h1>
        <p className="text-sm text-gray-600 mb-6">
          Wähle ein Passwort für zukünftige Anmeldungen.
        </p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <input
            type="password"
            value={password}
            onChange={e => setPassword(e.target.value)}
            placeholder="Neues Passwort"
            className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            autoFocus
            required
          />
          {error && <p className="text-sm text-red-600">{error}</p>}
          <button
            type="submit"
            disabled={busy}
            className="w-full px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-300"
          >
            Speichern
          </button>
        </form>
      </div>
    </div>
  );
}
