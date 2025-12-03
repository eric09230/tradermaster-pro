import { AchievementState, DetailedStats, TradeRecord } from '../types';

// ========================================
// localStorage Keys
// ========================================

const STORAGE_KEYS = {
  ACHIEVEMENT_STATE: 'tm_achievements',
  DETAILED_STATS: 'tm_stats',
  TRADE_HISTORY: 'tm_trade_history',
  USER_SETTINGS: 'tm_user_settings',
  VERSION: 'tm_version'
} as const;

const CURRENT_VERSION = '1.0.0';
const MAX_TRADE_HISTORY = 1000;

// ========================================
// Achievement State Persistence
// ========================================

export function saveAchievementState(state: AchievementState): void {
  try {
    localStorage.setItem(STORAGE_KEYS.ACHIEVEMENT_STATE, JSON.stringify(state));
  } catch (error) {
    console.error('Failed to save achievement state:', error);
  }
}

export function loadAchievementState(): AchievementState | null {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.ACHIEVEMENT_STATE);
    if (!data) return null;

    const state = JSON.parse(data) as AchievementState;
    // Clear newlyUnlocked on load (toasts should not persist across sessions)
    state.newlyUnlocked = [];
    return state;
  } catch (error) {
    console.error('Failed to load achievement state:', error);
    return null;
  }
}

// ========================================
// Detailed Stats Persistence
// ========================================

export function saveDetailedStats(stats: DetailedStats): void {
  try {
    localStorage.setItem(STORAGE_KEYS.DETAILED_STATS, JSON.stringify(stats));
  } catch (error) {
    console.error('Failed to save detailed stats:', error);
  }
}

export function loadDetailedStats(): DetailedStats | null {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.DETAILED_STATS);
    if (!data) return null;

    return JSON.parse(data) as DetailedStats;
  } catch (error) {
    console.error('Failed to load detailed stats:', error);
    return null;
  }
}

// ========================================
// Trade History Persistence
// ========================================

export function saveTradeHistory(trades: TradeRecord[]): void {
  try {
    // Cap at MAX_TRADE_HISTORY entries (keep most recent)
    const cappedTrades = trades.slice(-MAX_TRADE_HISTORY);
    localStorage.setItem(STORAGE_KEYS.TRADE_HISTORY, JSON.stringify(cappedTrades));
  } catch (error) {
    console.error('Failed to save trade history:', error);
  }
}

export function loadTradeHistory(): TradeRecord[] {
  try {
    const data = localStorage.getItem(STORAGE_KEYS.TRADE_HISTORY);
    if (!data) return [];

    return JSON.parse(data) as TradeRecord[];
  } catch (error) {
    console.error('Failed to load trade history:', error);
    return [];
  }
}

// ========================================
// CSV Export
// ========================================

export function exportToCSV(data: any[], filename: string): void {
  try {
    if (data.length === 0) {
      alert('No data to export');
      return;
    }

    // Convert array of objects to CSV
    const headers = Object.keys(data[0]);
    const csvRows = [
      headers.join(','), // Header row
      ...data.map(row =>
        headers.map(header => {
          const value = row[header];
          // Escape commas and quotes in values
          const escaped = String(value).replace(/"/g, '""');
          return `"${escaped}"`;
        }).join(',')
      )
    ];

    const csvContent = csvRows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });

    // Create download link
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', filename);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);

    console.log(`✅ Exported ${data.length} records to ${filename}`);
  } catch (error) {
    console.error('Failed to export CSV:', error);
    alert('Failed to export data. Please try again.');
  }
}

// ========================================
// Clear All Data
// ========================================

export function clearAllData(): void {
  try {
    const keys = Object.values(STORAGE_KEYS);
    keys.forEach(key => localStorage.removeItem(key));
    console.log('✅ Cleared all TradeMaster Pro data from localStorage');
  } catch (error) {
    console.error('Failed to clear data:', error);
  }
}

// ========================================
// Version Check & Migration
// ========================================

export function checkVersion(): void {
  const storedVersion = localStorage.getItem(STORAGE_KEYS.VERSION);

  if (!storedVersion) {
    // First time user, set version
    localStorage.setItem(STORAGE_KEYS.VERSION, CURRENT_VERSION);
    console.log(`📦 TradeMaster Pro v${CURRENT_VERSION} initialized`);
  } else if (storedVersion !== CURRENT_VERSION) {
    // Version mismatch, may need migration
    console.warn(`⚠️ Version mismatch: stored=${storedVersion}, current=${CURRENT_VERSION}`);
    // Future: implement migration logic here
    localStorage.setItem(STORAGE_KEYS.VERSION, CURRENT_VERSION);
  }
}

// ========================================
// Utility Functions
// ========================================

export function getStorageInfo(): {
  used: number;
  quota: number;
  percentage: number;
  keys: string[];
} {
  try {
    const keys = Object.keys(localStorage).filter(key => key.startsWith('tm_'));
    let used = 0;

    keys.forEach(key => {
      const value = localStorage.getItem(key);
      used += (key.length + (value?.length || 0)) * 2; // UTF-16 encoding
    });

    const quota = 5 * 1024 * 1024; // 5MB typical limit
    const percentage = (used / quota) * 100;

    return {
      used,
      quota,
      percentage,
      keys
    };
  } catch (error) {
    console.error('Failed to get storage info:', error);
    return { used: 0, quota: 0, percentage: 0, keys: [] };
  }
}

export function logStorageInfo(): void {
  const info = getStorageInfo();
  console.log('📊 localStorage Usage:');
  console.log(`  Used: ${(info.used / 1024).toFixed(2)} KB`);
  console.log(`  Quota: ${(info.quota / 1024).toFixed(2)} KB`);
  console.log(`  Percentage: ${info.percentage.toFixed(2)}%`);
  console.log(`  Keys: ${info.keys.join(', ')}`);
}
