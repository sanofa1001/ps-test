import { IPC } from '../../common/constants';

export async function confirmPassword(password: string): Promise<boolean> {
  try {
    // Get password from electron-json-storage (source of truth)
    const res = await window.ipcRenderer.invoke(IPC.getPass);
    if (res && res.code === 1) {
      const storedPassword = res.password || 'password';
      return password === storedPassword;
    }
  } catch {
    // Fallback to localStorage if IPC fails
    const storedPassword = localStorage.getItem('ps_manager_password') || 'password';
    return password === storedPassword;
  }
  return false;
}
