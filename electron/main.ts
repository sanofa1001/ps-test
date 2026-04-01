import { app, BrowserWindow, Menu, ipcMain } from 'electron'
import path from 'node:path'
import moment from 'moment'

import { Ipc } from './ipc'
import { Sql } from './sqlite3'
import { registerExtendedIpc } from './registerExtendedIpc'
const storage = require('electron-json-storage');

process.env.DIST = path.join(__dirname, '../dist')
process.env.VITE_PUBLIC = app.isPackaged ? process.env.DIST : path.join(process.env.DIST, '../public')

// Window references
let loginWindow: BrowserWindow | null = null
let mainWindow: BrowserWindow | null = null
let isAppAuthenticated = false // ✅ Track if user is logged in

const sql: Sql = Sql.getInstance();
const VITE_DEV_SERVER_URL = process.env['VITE_DEV_SERVER_URL']

// ================= LOGIN WINDOW =================
function createLoginWindow(): BrowserWindow {
  const { screen } = require('electron')
  const primaryDisplay = screen.getPrimaryDisplay()
  const { width, height } = primaryDisplay.workAreaSize

  const windowWidth = 450
  const windowHeight = 580

  loginWindow = new BrowserWindow({
    width: windowWidth,
    height: windowHeight,
    x: Math.round((width - windowWidth) / 2),
    y: Math.round((height - windowHeight) / 2),
    frame: true,
    resizable: false,
    minimizable: false,
    maximizable: false,
    show: false,
    backgroundColor: '#0a0a0a',
    title: 'Login - PlayStation Manager',
    icon: path.join(process.env.VITE_PUBLIC, 'logo.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
    },
  })

  Menu.setApplicationMenu(null)

  // ✅ تحميل صفحة اللوجين فقط
  if (VITE_DEV_SERVER_URL) {
    loginWindow.loadURL(`${VITE_DEV_SERVER_URL}/#/login`)
  } else {
    loginWindow.loadFile(path.join(process.env.DIST, 'index.html'), {
      hash: '/login'
    })
  }

  // ✅ CRITICAL: حذف auth BEFORE page renders (dom-ready fires before did-finish-load)
  // This prevents React from seeing stale auth state on startup
  loginWindow.webContents.on('dom-ready', () => {
    loginWindow?.webContents.executeJavaScript(`
      localStorage.removeItem('ps_manager_authenticated');
      console.log('[Main] Auth cleared on dom-ready');
    `).catch(() => {});
  });

  // ✅ إظهار النافذة بعد ما تكون جاهزة + تأكد من focus
  loginWindow.once('ready-to-show', () => {
    loginWindow?.show()
    loginWindow?.focus()
    
    // CRITICAL: Focus webContents with delay so inputs receive clicks immediately
    // This fixes the Windows Electron bug where inputs need minimize/restore to work
    setTimeout(() => {
      loginWindow?.webContents.focus()
      // Force window to front on Windows
      if (process.platform === 'win32') {
        loginWindow?.setAlwaysOnTop(true, 'normal')
        loginWindow?.setAlwaysOnTop(false)
      }
    }, 100)
  })

  loginWindow.on('closed', () => {
    loginWindow = null
  })

  return loginWindow
}

// ================= MAIN WINDOW =================
function createMainWindow(): BrowserWindow {
  const { screen } = require('electron')
  const primaryDisplay = screen.getPrimaryDisplay()
  const { width, height } = primaryDisplay.workAreaSize

  mainWindow = new BrowserWindow({
    width: width,
    height: height,
    x: 0,
    y: 0,
    show: false,
    backgroundColor: '#0a0a0a', // ✅ يمنع الشاشة السودة
    title: 'PlayStation Manager',
    icon: path.join(process.env.VITE_PUBLIC, 'logo.png'),
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true,
      devTools: true,
    },
  })

  Menu.setApplicationMenu(null)

  // ✅ تحميل الصفحة بشكل واضح بدون فلاش
  if (VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(`${VITE_DEV_SERVER_URL}/#/`)
  } else {
    mainWindow.loadFile(path.join(process.env.DIST, 'index.html'))
  }

  mainWindow.once('ready-to-show', () => {
    mainWindow?.maximize()
    mainWindow?.show()
    mainWindow?.focus()
    
    // CRITICAL: Focus webContents with delay so inputs receive clicks immediately
    setTimeout(() => {
      mainWindow?.webContents.focus()
      // Force window to front on Windows
      if (process.platform === 'win32') {
        mainWindow?.setAlwaysOnTop(true, 'normal')
        mainWindow?.setAlwaysOnTop(false)
      }
    }, 100)

    // ✅ اقفل اللوجين بعد ما المين يظهر
    if (loginWindow && !loginWindow.isDestroyed()) {
      loginWindow.close()
      loginWindow = null
    }
  })

  mainWindow.on('closed', () => {
    mainWindow = null
  })

  return mainWindow
}

// ================= APP EVENTS =================
app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    isAppAuthenticated = false; // ✅ Reset auth on app close
    app.quit()
    loginWindow = null
    mainWindow = null
  }
})

app.on('activate', () => {
  if (BrowserWindow.getAllWindows().length === 0) {
    if (!mainWindow && !loginWindow) {
      createLoginWindow()
    }
  }
})

// ================= LOGIN SUCCESS =================
ipcMain.handle('login-success', async (_event, args) => {
  const { username, password } = args || {};
  
  // ✅ CRITICAL: Verify credentials before opening main window
  // This prevents bypassing login by manipulating localStorage
  try {
    const res = storage.getSync('myData');
    const storedUsername = res?.credentials?.userName || 'admin';
    const storedPassword = res?.credentials?.password || 'password';
    
    if (username !== storedUsername || password !== storedPassword) {
      console.error('[Main] Login rejected: Invalid credentials');
      return { code: 0, msg: 'Invalid credentials' };
    }
  } catch (err) {
    console.error('[Main] Error verifying credentials:', err);
    return { code: 0, msg: 'Verification error' };
  }

  if (loginWindow && !loginWindow.isDestroyed()) {
    loginWindow.hide()
  }

  // Mark app as authenticated
  isAppAuthenticated = true;
  
  const mainWin = createMainWindow()
  
  // ✅ Send auth state to main window after it loads
  mainWin.webContents.on('dom-ready', () => {
    if (isAppAuthenticated) {
      mainWin.webContents.send('auth-state', { isAuthenticated: true });
    }
  });

  // Update window reference for IPC handlers so notifications work
  const ipcHandlers = (global as any).ipcHandlers;
  if (ipcHandlers) {
    ipcHandlers.win = mainWin;
  }
  
  return { code: 1 }
})

// ================= APP START =================
app.whenReady().then(async () => {
  await sql.createTables()

  try {
    // Initialize IPC handlers - window reference will be set after login
    const ipcHandlers = new Ipc(null as any, sql);
    registerExtendedIpc(sql, null as any);
    
    // Store references globally so they can be accessed after window creation
    (global as any).ipcHandlers = ipcHandlers;
    (global as any).sqlInstance = sql;
  } catch (err) {
    console.error(err)
  }

  // ✅ معالجة انقطاع الكهرباء (زي ما عندك)
  try {
    const expiredSessions = await sql.allAsync<any>(
      `SELECT SessionID, PlayStationID, EndTime FROM Sessions 
       WHERE SessionStatus = 'active' 
       AND EndTime IS NOT NULL 
       AND EndTime < datetime('now', 'localtime')`
    );

    for (const session of expiredSessions) {
      const endTime = moment().format('YYYY-MM-DD HH:mm:ss');

      await sql.runSql(
        `UPDATE SessionSegments 
         SET EndTime = ?, SegmentCost = 0 
         WHERE SessionID = ? AND EndTime IS NULL`,
        [endTime, session.SessionID]
      );

      await sql.runSql(
        `UPDATE Sessions 
         SET EndTime = ?, DurationMinutes = 0, SessionCost = 0, SessionStatus = 'ended' 
         WHERE SessionID = ?`,
        [endTime, session.SessionID]
      );

      await sql.runSql(
        `UPDATE PlayStations 
         SET IsAvailable = 1, DeviceStatus = 'available' 
         WHERE PlayStationID = ?`,
        [session.PlayStationID]
      );
    }
  } catch (err) {
    console.error(err)
  }

  // ✅ افتح اللوجين مباشرة
  createLoginWindow()

  // ✅ إعدادات أول مرة
  storage.has('myData', function (error: any, hasData: boolean) {
    if (error) throw error;
    if (!hasData) {
      storage.set('myData', {
        credentials: {
          userName: 'admin',
          password: 'password',
        },
        prices: {
          PS3: { single: 15, dual: 15 },
          PS4: { single: 20, dual: 25 },
          PS5: { single: 25, dual: 30 },
        },
      }, function (error: any) {
        if (error) throw error;
      });
    }
  });
})