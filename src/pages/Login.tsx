import { useState, useEffect, useCallback, memo } from "react";
import { FiUser, FiLock, FiArrowLeft, FiMonitor } from "react-icons/fi";
import { IPC } from "../../common/constants";

interface LoginProps {
  onLogin: (username: string, password: string) => Promise<boolean>;
}

const ErrorIcon = memo(() => (
  <svg className="w-4 h-4 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8.707 7.293a1 1 0 00-1.414 1.414L8.586 10l-1.293 1.293a1 1 0 101.414 1.414L10 11.414l1.293 1.293a1 1 0 001.414-1.414L11.414 10l1.293-1.293a1 1 0 00-1.414-1.414L10 8.586 8.707 7.293z" clipRule="evenodd" />
  </svg>
));

export default function Login({ onLogin }: LoginProps) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    setTimeout(() => {
      window.ipcRenderer.invoke(IPC.getPass)
        .then((res) => {
          if (res.code === 1) {
            localStorage.setItem('ps_manager_username', res.username || 'admin');
            localStorage.setItem('ps_manager_password', res.password || 'password');
          }
        })
        .catch(() => {});
    }, 0);
  }, []);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setIsLoading(true);

    const success = await onLogin(username, password);

    if (success) {
      try {
        // Send credentials to main process for verification
        await window.ipcRenderer.invoke('login-success', { username, password });
        return;
      } catch (err) {
        console.error(err);
      }
    }

    setError("اسم المستخدم أو كلمة المرور غير صحيحة");
    setIsLoading(false);
  }, [username, password, onLogin]);

  return (
    <div
      dir="rtl"
      className="flex min-h-screen w-full items-center justify-center bg-neutral-950 px-4"
    >
      <div className="w-full max-w-sm">

        {/* 🔥 Header */}
        <div className="text-center mb-10">
          <div className="inline-flex items-center justify-center w-16 h-16 rounded-xl bg-gradient-to-br from-red-600 to-red-700 mb-4 shadow-lg">
            <FiMonitor className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-bold text-white mb-2">تسجيل الدخول</h1>
          <p className="text-neutral-500 text-sm">أدخل بياناتك للوصول للنظام</p>
        </div>

        {/* 🔥 Form */}
        <form onSubmit={handleSubmit} className="space-y-4">

          <div>
            <label className="block text-sm font-medium text-neutral-400 mb-2">
              اسم المستخدم
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                <FiUser className="h-5 w-5 text-neutral-500" />
              </div>
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                className="w-full pr-12 pl-4 py-3.5 rounded-lg bg-neutral-900 border border-neutral-800 text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                placeholder="أدخل اسم المستخدم"
                autoFocus
                required
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-neutral-400 mb-2">
              كلمة المرور
            </label>
            <div className="relative">
              <div className="absolute inset-y-0 right-0 pr-4 flex items-center pointer-events-none">
                <FiLock className="h-5 w-5 text-neutral-500" />
              </div>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full pr-12 pl-4 py-3.5 rounded-lg bg-neutral-900 border border-neutral-800 text-white focus:outline-none focus:ring-2 focus:ring-red-600"
                placeholder="أدخل كلمة المرور"
                required
              />
            </div>
          </div>

          {error && (
            <div className="flex items-center gap-2 p-3 rounded-lg bg-red-500/10 border border-red-500/20 text-red-400 text-sm">
              <ErrorIcon />
              {error}
            </div>
          )}

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3.5 rounded-lg bg-red-600 hover:bg-red-700 text-white font-semibold disabled:opacity-70 flex items-center justify-center gap-2 transition"
          >
            {isLoading ? (
              <>
                <div className="w-5 h-5 border-2 border-white/30 border-t-white rounded-full animate-spin" />
                جاري الدخول...
              </>
            ) : (
              <>
                تسجيل الدخول
                <FiArrowLeft className="w-5 h-5" />
              </>
            )}
          </button>
        </form>

        {/* 🔥 Footer */}
        <div className="mt-12 text-center">
          <p className="text-neutral-600 text-xs">
            © 2025 PlayStation Manager
          </p>

          <p className="text-neutral-500 text-xs mt-1">
            صنع بواسطة{" "}
            <span className="text-red-600 font-semibold hover:text-red-500 transition cursor-default">
              Eslam Kamal
            </span>
          </p>
        </div>

      </div>
    </div>
  );
}