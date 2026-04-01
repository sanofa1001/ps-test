import { createContext, useContext, useState, ReactNode, useEffect } from 'react';
import { IPC } from '../../common/constants';

interface AuthContextType {
  isAuthenticated: boolean;
  isAppLocked: boolean;
  showPasswordModal: boolean;
  login: (username: string, password: string) => Promise<boolean>;
  logout: () => void;
  lockApp: () => void;
  unlockApp: (password: string) => boolean;
  requestUnlock: () => void;
  hidePasswordModal: () => void;
  updateCredentials: (username: string, password: string) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const DEFAULT_USERNAME = 'admin';
const DEFAULT_PASSWORD = 'password';

const USERNAME_KEY = 'ps_manager_username';
const PASSWORD_KEY = 'ps_manager_password';
const AUTH_SESSION_KEY = 'ps_manager_session_auth';

export function AuthProvider({ children }: { children: ReactNode }) {

  // ✅ CRITICAL: Always start as NOT authenticated
  // sessionStorage is cleared when window closes, preventing auto-login bypass
  const [isAuthenticated, setIsAuthenticated] = useState(false);

  const [isAppLocked, setIsAppLocked] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);

  const [storedUsername, setStoredUsername] = useState(DEFAULT_USERNAME);
  const [storedPassword, setStoredPassword] = useState(DEFAULT_PASSWORD);

  // ✅ Verify credentials from electron storage on mount
  useEffect(() => {
    const verifyAuth = async () => {
      try {
        // Check if there's an active session (sessionStorage persists during window lifetime)
        const sessionAuth = sessionStorage.getItem(AUTH_SESSION_KEY) === 'true';
        
        if (sessionAuth) {
          // Verify credentials are still valid in electron storage
          const res = await window.ipcRenderer.invoke(IPC.getPass);
          if (res && res.code === 1) {
            setStoredUsername(res.username || DEFAULT_USERNAME);
            setStoredPassword(res.password || DEFAULT_PASSWORD);
            setIsAuthenticated(true);
          }
        }
      } catch {
        // Silent fail - stay not authenticated
      }
    };
    
    verifyAuth();
  }, []);

  // ✅ Listen for auth state from main process (when main window opens after login)
  useEffect(() => {
    const handleAuthState = (_event: any, data: { isAuthenticated: boolean }) => {
      if (data.isAuthenticated) {
        setIsAuthenticated(true);
        sessionStorage.setItem(AUTH_SESSION_KEY, 'true');
      }
    };

    window.ipcRenderer.on('auth-state', handleAuthState);

    return () => {
      window.ipcRenderer.removeListener('auth-state', handleAuthState);
    };
  }, []);

  // ✅ Async login that fetches from electron storage (source of truth)
  const login = async (username: string, password: string): Promise<boolean> => {
    try {
      // Get latest credentials from electron storage
      const res = await window.ipcRenderer.invoke(IPC.getPass);
      if (res && res.code === 1) {
        const storedUser = res.username || DEFAULT_USERNAME;
        const storedPass = res.password || DEFAULT_PASSWORD;
        
        // Update local state
        setStoredUsername(storedUser);
        setStoredPassword(storedPass);
        localStorage.setItem(USERNAME_KEY, storedUser);
        localStorage.setItem(PASSWORD_KEY, storedPass);
        
        // Verify
        if (username === storedUser && password === storedPass) {
          setIsAuthenticated(true);
          sessionStorage.setItem(AUTH_SESSION_KEY, 'true');
          return true;
        }
      }
    } catch {
      // Fallback to state if IPC fails
      if (username === storedUsername && password === storedPassword) {
        setIsAuthenticated(true);
        sessionStorage.setItem(AUTH_SESSION_KEY, 'true');
        return true;
      }
    }
    return false;
  };

  const logout = () => {
    setIsAuthenticated(false);
    sessionStorage.removeItem(AUTH_SESSION_KEY);
  };

  const lockApp = () => {
    setIsAppLocked(true);
  };

  const unlockApp = (password: string): boolean => {
    if (password === storedPassword) {
      setIsAppLocked(false);
      setShowPasswordModal(false);
      return true;
    }
    return false;
  };

  const requestUnlock = () => {
    if (isAppLocked) {
      setShowPasswordModal(true);
    }
  };

  const hidePasswordModal = () => {
    setShowPasswordModal(false);
  };

  // Update credentials in both localStorage (for backup) and state
  const updateCredentials = (username: string, password: string) => {
    setStoredUsername(username);
    setStoredPassword(password);
    localStorage.setItem(USERNAME_KEY, username);
    localStorage.setItem(PASSWORD_KEY, password);
  };

  return (
    <AuthContext.Provider value={{
      isAuthenticated,
      isAppLocked,
      showPasswordModal,
      login,
      logout,
      lockApp,
      unlockApp,
      requestUnlock,
      hidePasswordModal,
      updateCredentials
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}