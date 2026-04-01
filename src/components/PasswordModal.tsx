import { useState } from 'react';
import { useAuth } from '../context/AuthContext';

interface PasswordModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
}

export default function PasswordModal({ isOpen, onClose, onSuccess }: PasswordModalProps) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const { unlockApp } = useAuth();

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (unlockApp(password)) {
      onSuccess();
      setPassword('');
      setError('');
    } else {
      setError('كلمة المرور غير صحيحة');
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60">
      <div className="rounded-lg border border-neutral-800 bg-neutral-900 p-6 shadow-xl w-96">
        <h2 className="mb-4 text-lg font-semibold text-white">فتح التطبيق</h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-neutral-400 mb-2">
              كلمة المرور
            </label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full rounded-lg border border-neutral-700 bg-neutral-800 px-3 py-2 text-white placeholder-neutral-500 focus:border-neutral-500 focus:outline-none"
              placeholder="أدخل كلمة المرور"
              autoFocus
            />
          </div>
          {error && (
            <div className="text-red-400 text-sm">{error}</div>
          )}
          <div className="flex gap-2">
            <button
              type="submit"
              className="flex-1 rounded-lg bg-blue-600 py-2 font-medium text-white transition hover:bg-blue-500"
            >
              فتح
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex-1 rounded-lg bg-neutral-700 py-2 font-medium text-white transition hover:bg-neutral-600"
            >
              إلغاء
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
