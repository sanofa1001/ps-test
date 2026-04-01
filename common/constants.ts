export const IPC = {
  createPlaystation: 'Create Playstation',
  getAllPlaystations: 'Get All Playstations',
  getSession: 'Get Session',
  Reserve: 'Start Session',
  End: 'End Session',
  switchSessionMode: 'Switch Session Mode',
  getPass: 'get password from json',
  UpdatePrice: 'Update To New Price',
  UpdataPassword: 'Update Admin Password',
  Delete: 'Delete By ID',
  Reset: 'Reset DataBase',

  setDeviceStatus: 'Set Device Status',
  timerStart: 'Device Timer Start',
  timerPause: 'Device Timer Pause',
  timerResume: 'Device Timer Resume',
  getDeviceTimer: 'Get Device Timer',

  productsList: 'Products List',
  productUpsert: 'Product Upsert',
  productDelete: 'Product Delete',
  productAdjustStock: 'Product Adjust Stock',

  posCreateInvoice: 'POS Create Invoice',

  debtsList: 'Debts List',
  debtAdd: 'Debt Add',
  debtUpdate: 'Debt Update',
  debtMarkPaid: 'Debt Mark Paid',
  debtDelete: 'Debt Delete',

  getPricingSettings: 'Get Pricing Settings',
  setPricingSettings: 'Set Pricing Settings',

  sessionsHistory: 'Sessions History',
  getActiveSession: 'Get Active Session',

  reportsSummary: 'Reports Summary',
  reportsDateRange: 'Reports Date Range',

  notifyTick: 'Notify Tick',

  // Window management
  loginSuccess: 'login-success',
} as const;

export const labels = {
  welcome: 'مرحباً',
  availablePlayStations: 'أجهزة متاحة',
  home: 'الرئيسية',
  admin: 'الإعدادات',
  debts: 'الديون',
  products: 'المنتجات',
  reports: 'التقارير',
  sessions: 'الجلسات',
} as const;

export const LOW_STOCK_THRESHOLD = 5;
