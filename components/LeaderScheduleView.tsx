import React, { useState, useEffect, useMemo } from 'react';
import { createPortal } from 'react-dom';
import { supabase } from '../services/supabaseClient';
import { AdminUser } from '../types';
import {
  Calendar,
  ChevronLeft,
  ChevronRight,
  Plus,
  Trash2,
  Save,
  Copy,
  Users,
  Check,
  Loader2,
  UserPlus,
  RotateCcw,
  X,
  Upload,
  ChevronDown,
  ChevronUp
} from 'lucide-react';

export type ScheduleTabKey = 'picker' | 'pendingan' | 'off_harian' | 'off_borongan';
export type ShiftKey = 'akmal' | 'rian';
export type DayKey = 'senin' | 'selasa' | 'rabu' | 'kamis' | 'jumat' | 'sabtu' | 'minggu';
export type DayStatus = 'MASUK' | 'OFF';

export interface EmployeeScheduleRow {
  id: string;
  name: string;
  days: Record<DayKey, DayStatus>;
}

export interface ShiftScheduleData {
  akmal: EmployeeScheduleRow[];
  rian: EmployeeScheduleRow[];
}

export type MonthScheduleData = Record<ScheduleTabKey, ShiftScheduleData>;
export type AllSchedulesStore = Record<string, MonthScheduleData>; // key: 'YYYY-MM'

interface LeaderScheduleViewProps {
  currentAdmin?: AdminUser | null;
}

const STORAGE_KEY = 'kalindo_leader_schedules_v1';
const TABLE_NAME = 'leader_off_schedules';

const TABS: Array<{ key: ScheduleTabKey; label: string; shortLabel: string; desc: string }> = [
  { key: 'picker', label: 'Jadwal Off Picker', shortLabel: 'Off Picker', desc: 'Jadwal masuk dan off picker per hari' },
  { key: 'pendingan', label: 'Jadwal Pendingan', shortLabel: 'Pendingan', desc: 'Jadwal petugas pendingan per hari' },
  { key: 'off_harian', label: 'Off Harian', shortLabel: 'Off Harian', desc: 'Jadwal karyawan harian per hari' },
  { key: 'off_borongan', label: 'Off Borongan', shortLabel: 'Off Borongan', desc: 'Jadwal karyawan borongan per hari' },
];

const DAYS: Array<{ key: DayKey; label: string; shortLabel: string }> = [
  { key: 'senin', label: 'Senin', shortLabel: 'Sen' },
  { key: 'selasa', label: 'Selasa', shortLabel: 'Sel' },
  { key: 'rabu', label: 'Rabu', shortLabel: 'Rab' },
  { key: 'kamis', label: 'Kamis', shortLabel: 'Kam' },
  { key: 'jumat', label: 'Jumat', shortLabel: 'Jum' },
  { key: 'sabtu', label: 'Sabtu', shortLabel: 'Sab' },
  { key: 'minggu', label: 'Minggu', shortLabel: 'Min' },
];

const MONTH_NAMES = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

const createDefaultDays = (): Record<DayKey, DayStatus> => ({
  senin: 'MASUK',
  selasa: 'MASUK',
  rabu: 'MASUK',
  kamis: 'MASUK',
  jumat: 'MASUK',
  sabtu: 'MASUK',
  minggu: 'MASUK',
});

const createEmptyMonthData = (): MonthScheduleData => ({
  picker: { akmal: [], rian: [] },
  pendingan: { akmal: [], rian: [] },
  off_harian: { akmal: [], rian: [] },
  off_borongan: { akmal: [], rian: [] },
});

const formatMonthKey = (year: number, monthIndex: number): string => {
  return `${year}-${String(monthIndex + 1).padStart(2, '0')}`;
};

const getPrevMonthKey = (monthKey: string): string => {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 2, 1);
  return formatMonthKey(d.getFullYear(), d.getMonth());
};

const shiftMonthKey = (monthKey: string, delta: number): string => {
  const [y, m] = monthKey.split('-').map(Number);
  const d = new Date(y, m - 1 + delta, 1);
  return formatMonthKey(d.getFullYear(), d.getMonth());
};

const formatMonthLabel = (monthKey: string): string => {
  const [y, m] = monthKey.split('-').map(Number);
  return `${MONTH_NAMES[(m - 1) % 12]} ${y}`;
};

export const LeaderScheduleView: React.FC<LeaderScheduleViewProps> = ({ currentAdmin }) => {
  const now = new Date();
  const currentMonthKey = formatMonthKey(now.getFullYear(), now.getMonth());

  const [selectedMonth, setSelectedMonth] = useState<string>(currentMonthKey);
  const [activeTab, setActiveTab] = useState<ScheduleTabKey>('picker');
  const [shiftFilter, setShiftFilter] = useState<'ALL' | ShiftKey>('ALL');

  const [store, setStore] = useState<AllSchedulesStore>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : {};
    } catch {
      return {};
    }
  });

  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState<boolean>(false);
  const [tableMissingError, setTableMissingError] = useState<boolean>(false);
  const [toastMsg, setToastMsg] = useState<string>('');
  const [employeeSuggestions, setEmployeeSuggestions] = useState<string[]>([]);

  // Per-shift quick add input & quick-pick drawer
  const [newNames, setNewNames] = useState<Record<ShiftKey, string>>({ akmal: '', rian: '' });
  const [showQuickPick, setShowQuickPick] = useState<Record<ShiftKey, boolean>>({ akmal: false, rian: false });
  const [openDropdownShift, setOpenDropdownShift] = useState<ShiftKey | null>(null);
  const [highlightedIdx, setHighlightedIdx] = useState<number>(0);
  const dropdownListRef = React.useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!openDropdownShift || !dropdownListRef.current) return;
    const activeEl = dropdownListRef.current.querySelector(`[data-dropdown-idx="${highlightedIdx}"]`) as HTMLElement | null;
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [highlightedIdx, openDropdownShift]);

  // Secret in-memory devmodenew trigger (resets on page refresh)
  const [isBulkDevUnlocked, setIsBulkDevUnlocked] = useState<boolean>(false);
  const [isBulkModalOpen, setIsBulkModalOpen] = useState<boolean>(false);
  const [bulkModalTab, setBulkModalTab] = useState<'ADD_STAFF' | 'MASS_OFF'>('ADD_STAFF');
  const [bulkTargetShift, setBulkTargetShift] = useState<ShiftKey>('akmal');
  const [bulkStaffText, setBulkStaffText] = useState<string>('');
  const [bulkOffDays, setBulkOffDays] = useState<DayKey[]>([]);
  const [bulkOffSelectedIds, setBulkOffSelectedIds] = useState<string[]>([]);
  const [bulkOffPasteText, setBulkOffPasteText] = useState<string>('');
  const [isCopyingPrevMonth, setIsCopyingPrevMonth] = useState<boolean>(false);
  const [showCopyPrevMenu, setShowCopyPrevMenu] = useState<boolean>(false);

  const showToast = (msg: string) => {
    setToastMsg(msg);
    setTimeout(() => setToastMsg(''), 2500);
  };

  // Detect typing "devmodenew" anywhere on this screen (in-memory only, lost on refresh)
  useEffect(() => {
    let buffer = '';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key.length === 1 && /^[a-z0-9]$/i.test(e.key)) {
        buffer = (buffer + e.key.toLowerCase()).slice(-10);
        if (buffer === 'devmodenew') {
          setIsBulkDevUnlocked(true);
          showToast('Fitur Input Massal Staff aktif (hilang saat refresh).');
          buffer = '';
        }
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Load employee suggestions once
  useEffect(() => {
    let mounted = true;
    const loadEmployees = async () => {
      try {
        const { data: empData } = await supabase
          .from('employees')
          .select('name')
          .order('name', { ascending: true });
        if (!mounted || !Array.isArray(empData)) return;
        const names = Array.from(
          new Set(empData.map((e: any) => (e.name || '').trim()).filter(Boolean))
        );
        setEmployeeSuggestions(names);
      } catch (err) {
        console.error('Error loading employees:', err);
      }
    };
    loadEmployees();
    return () => {
      mounted = false;
    };
  }, []);

  // Load schedules per month from dedicated leader_off_schedules table
  useEffect(() => {
    let mounted = true;
    const loadMonthFromDb = async () => {
      setIsLoading(true);
      try {
        const { data, error } = await supabase
          .from(TABLE_NAME)
          .select('*')
          .eq('month_key', selectedMonth)
          .order('created_at', { ascending: true });

        if (!mounted) return;

        if (error) {
          if (error.code === '42P01' || (error.message || '').toLowerCase().includes('does not exist')) {
            setTableMissingError(true);
          }
          throw error;
        }

        setTableMissingError(false);

        const nextMonth = createEmptyMonthData();
        (data || []).forEach((r: any) => {
          const tab = r.tab_key as ScheduleTabKey;
          const shift = r.shift_key as ShiftKey;
          if (!nextMonth[tab] || !nextMonth[tab][shift]) return;
          nextMonth[tab][shift].push({
            id: r.id,
            name: r.staff_name,
            days: {
              senin: r.senin === 'OFF' ? 'OFF' : 'MASUK',
              selasa: r.selasa === 'OFF' ? 'OFF' : 'MASUK',
              rabu: r.rabu === 'OFF' ? 'OFF' : 'MASUK',
              kamis: r.kamis === 'OFF' ? 'OFF' : 'MASUK',
              jumat: r.jumat === 'OFF' ? 'OFF' : 'MASUK',
              sabtu: r.sabtu === 'OFF' ? 'OFF' : 'MASUK',
              minggu: r.minggu === 'OFF' ? 'OFF' : 'MASUK',
            },
          });
        });

        setStore(prev => {
          const updated = { ...prev, [selectedMonth]: nextMonth };
          localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
          return updated;
        });
        setHasUnsavedChanges(false);
      } catch (err) {
        console.error('Error loading leader_off_schedules:', err);
      } finally {
        if (mounted) setIsLoading(false);
      }
    };

    loadMonthFromDb();
    return () => {
      mounted = false;
    };
  }, [selectedMonth]);

  const saveQueueRef = React.useRef<Promise<void>>(Promise.resolve());

  const persistStore = async (nextStore: AllSchedulesStore, silent = false) => {
    setStore(nextStore);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(nextStore));
    const targetMonthKey = selectedMonth;
    const targetMonth = nextStore[targetMonthKey] || createEmptyMonthData();

    saveQueueRef.current = saveQueueRef.current.then(async () => {
      setIsSaving(true);
      try {
        const rowsToInsert: any[] = [];

        (['picker', 'pendingan', 'off_harian', 'off_borongan'] as ScheduleTabKey[]).forEach(tab => {
          (['akmal', 'rian'] as ShiftKey[]).forEach(shift => {
            (targetMonth[tab]?.[shift] || []).forEach(row => {
              rowsToInsert.push({
                month_key: targetMonthKey,
                tab_key: tab,
                shift_key: shift,
                staff_name: row.name,
                senin: row.days.senin,
                selasa: row.days.selasa,
                rabu: row.days.rabu,
                kamis: row.days.kamis,
                jumat: row.days.jumat,
                sabtu: row.days.sabtu,
                minggu: row.days.minggu,
                updated_by: currentAdmin?.username || 'admin',
                updated_at: new Date().toISOString(),
              });
            });
          });
        });

        const { error: delError } = await supabase
          .from(TABLE_NAME)
          .delete()
          .eq('month_key', targetMonthKey);

        if (delError) {
          if (delError.code === '42P01' || (delError.message || '').toLowerCase().includes('does not exist')) {
            setTableMissingError(true);
          }
          throw delError;
        }

        if (rowsToInsert.length > 0) {
          const { error: insError } = await supabase
            .from(TABLE_NAME)
            .insert(rowsToInsert);
          if (insError) throw insError;
        }

        setTableMissingError(false);
        setHasUnsavedChanges(false);
        if (!silent) showToast(`Jadwal ${formatMonthLabel(targetMonthKey)} tersimpan ke tabel ${TABLE_NAME}.`);
      } catch (err: any) {
        console.error('Failed saving schedule to DB:', err);
        setHasUnsavedChanges(true);
        if (!silent) showToast(`Gagal simpan ke ${TABLE_NAME} (cek apakah tabel sudah dibuat).`);
      } finally {
        setIsSaving(false);
      }
    });

    return saveQueueRef.current;
  };

  const monthData: MonthScheduleData = useMemo(() => {
    const raw = store[selectedMonth];
    const base = createEmptyMonthData();
    if (!raw) return base;
    return {
      picker: {
        akmal: raw.picker?.akmal || [],
        rian: raw.picker?.rian || [],
      },
      pendingan: {
        akmal: raw.pendingan?.akmal || [],
        rian: raw.pendingan?.rian || [],
      },
      off_harian: {
        akmal: raw.off_harian?.akmal || [],
        rian: raw.off_harian?.rian || [],
      },
      off_borongan: {
        akmal: raw.off_borongan?.akmal || [],
        rian: raw.off_borongan?.rian || [],
      },
    };
  }, [store, selectedMonth]);

  const activeTabData = monthData[activeTab];

  const updateShiftRows = (shift: ShiftKey, updater: (rows: EmployeeScheduleRow[]) => EmployeeScheduleRow[]) => {
    const nextMonth: MonthScheduleData = {
      ...monthData,
      [activeTab]: {
        ...monthData[activeTab],
        [shift]: updater(monthData[activeTab][shift]),
      },
    };
    const nextStore: AllSchedulesStore = {
      ...store,
      [selectedMonth]: nextMonth,
    };
    setHasUnsavedChanges(true);
    persistStore(nextStore, true);
  };

  const handleNameInputChange = (shift: ShiftKey, val: string) => {
    if (val.toLowerCase().includes('devmodenew')) {
      const cleaned = val.replace(/devmodenew/gi, '').trim();
      setNewNames(prev => ({ ...prev, [shift]: cleaned }));
      setIsBulkDevUnlocked(true);
      showToast('Fitur Input Massal Staff aktif (hilang saat refresh).');
      return;
    }
    setNewNames(prev => ({ ...prev, [shift]: val }));
  };

  const handleAddEmployee = (shift: ShiftKey, explicitName?: string) => {
    const rawName = (explicitName ?? newNames[shift]).trim();
    if (!rawName) return;

    const existing = activeTabData[shift];
    if (existing.some(r => r.name.toLowerCase() === rawName.toLowerCase())) {
      showToast(`${rawName} sudah ada di Shift ${shift === 'akmal' ? 'Akmal' : 'Rian'}.`);
      return;
    }

    const newRow: EmployeeScheduleRow = {
      id: `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      name: rawName,
      days: createDefaultDays(),
    };

    updateShiftRows(shift, rows => [...rows, newRow]);
    if (!explicitName) {
      setNewNames(prev => ({ ...prev, [shift]: '' }));
    }
  };

  const parsedBulkNames = useMemo(() => {
    if (!bulkStaffText.trim()) return [];
    const seen = new Set<string>();
    const result: string[] = [];
    bulkStaffText
      .split(/[\r\n,;]+/)
      .map(s => s.trim())
      .filter(Boolean)
      .forEach(name => {
        const key = name.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          result.push(name);
        }
      });
    return result;
  }, [bulkStaffText]);

  const handleBulkAddStaff = () => {
    if (parsedBulkNames.length === 0) return;

    const existingSet = new Set(
      activeTabData[bulkTargetShift].map(r => r.name.toLowerCase())
    );
    const toAdd = parsedBulkNames.filter(name => !existingSet.has(name.toLowerCase()));

    if (toAdd.length === 0) {
      showToast('Semua nama sudah ada di shift tersebut.');
      return;
    }

    const newRows: EmployeeScheduleRow[] = toAdd.map((name, idx) => ({
      id: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
      name,
      days: createDefaultDays(),
    }));

    updateShiftRows(bulkTargetShift, rows => [...rows, ...newRows]);
    setBulkStaffText('');
    setIsBulkModalOpen(false);
    showToast(`${toAdd.length} nama staff ditambahkan ke Shift ${bulkTargetShift === 'akmal' ? 'Akmal' : 'Rian'}.`);
  };

  const handleApplyBulkStatus = (targetStatus: DayStatus) => {
    if (bulkOffDays.length === 0 || bulkOffSelectedIds.length === 0) return;
    const selectedIdSet = new Set(bulkOffSelectedIds);

    updateShiftRows(bulkTargetShift, rows =>
      rows.map(row => {
        if (!selectedIdSet.has(row.id)) return row;
        const nextDays = { ...row.days };
        bulkOffDays.forEach(d => {
          nextDays[d] = targetStatus;
        });
        return { ...row, days: nextDays };
      })
    );

    showToast(
      `${bulkOffSelectedIds.length} staff diubah ke ${targetStatus === 'OFF' ? 'Off' : 'Masuk'} untuk ${bulkOffDays.length} hari.`
    );
  };

  const handleToggleDay = (shift: ShiftKey, rowId: string, day: DayKey) => {
    updateShiftRows(shift, rows =>
      rows.map(row =>
        row.id === rowId
          ? {
              ...row,
              days: {
                ...row.days,
                [day]: row.days[day] === 'MASUK' ? 'OFF' : 'MASUK',
              },
            }
          : row
      )
    );
  };

  const handleDeleteEmployee = (shift: ShiftKey, rowId: string) => {
    updateShiftRows(shift, rows => rows.filter(r => r.id !== rowId));
  };

  const handleCopyFromPreviousMonth = async (
    mode: 'NAMES_ONLY' | 'WITH_SCHEDULE' = 'WITH_SCHEDULE',
    targetShift?: ShiftKey
  ) => {
    const prevKey = getPrevMonthKey(selectedMonth);
    setShowCopyPrevMenu(false);
    setIsCopyingPrevMonth(true);

    try {
      let prevMonth = store[prevKey];
      const hasPrevInMemory =
        prevMonth &&
        prevMonth[activeTab] &&
        (prevMonth[activeTab].akmal.length > 0 || prevMonth[activeTab].rian.length > 0);

      if (!hasPrevInMemory) {
        const { data, error } = await supabase
          .from(TABLE_NAME)
          .select('*')
          .eq('month_key', prevKey)
          .eq('tab_key', activeTab)
          .order('created_at', { ascending: true });

        if (error) throw error;

        const fetchedTab: ShiftScheduleData = { akmal: [], rian: [] };
        (data || []).forEach((r: any) => {
          const s = r.shift_key as ShiftKey;
          if (!fetchedTab[s]) return;
          fetchedTab[s].push({
            id: r.id,
            name: r.staff_name,
            days: {
              senin: r.senin === 'OFF' ? 'OFF' : 'MASUK',
              selasa: r.selasa === 'OFF' ? 'OFF' : 'MASUK',
              rabu: r.rabu === 'OFF' ? 'OFF' : 'MASUK',
              kamis: r.kamis === 'OFF' ? 'OFF' : 'MASUK',
              jumat: r.jumat === 'OFF' ? 'OFF' : 'MASUK',
              sabtu: r.sabtu === 'OFF' ? 'OFF' : 'MASUK',
              minggu: r.minggu === 'OFF' ? 'OFF' : 'MASUK',
            },
          });
        });

        prevMonth = {
          ...(prevMonth || createEmptyMonthData()),
          [activeTab]: fetchedTab,
        };
      }

      const prevTab = prevMonth?.[activeTab];
      const sourceAkmal = prevTab?.akmal || [];
      const sourceRian = prevTab?.rian || [];

      if (targetShift) {
        const src = targetShift === 'akmal' ? sourceAkmal : sourceRian;
        if (src.length === 0) {
          showToast(`Shift ${targetShift === 'akmal' ? 'Akmal' : 'Rian'} kosong pada ${formatMonthLabel(prevKey)}.`);
          return;
        }
      } else if (sourceAkmal.length === 0 && sourceRian.length === 0) {
        showToast(`Belum ada data di ${formatMonthLabel(prevKey)} untuk tab ini.`);
        return;
      }

      const cloneRows = (srcRows: EmployeeScheduleRow[], existingRows: EmployeeScheduleRow[]) => {
        const existingMap = new Map(existingRows.map(r => [r.name.toLowerCase(), r]));
        const merged = [...existingRows];
        let addedCount = 0;

        srcRows.forEach((r, idx) => {
          const key = r.name.toLowerCase();
          if (!existingMap.has(key)) {
            merged.push({
              id: `${Date.now()}_${idx}_${Math.random().toString(36).slice(2, 6)}`,
              name: r.name,
              days: mode === 'WITH_SCHEDULE' ? { ...r.days } : createDefaultDays(),
            });
            addedCount += 1;
          }
        });
        return { merged, addedCount };
      };

      const akmalRes =
        !targetShift || targetShift === 'akmal'
          ? cloneRows(sourceAkmal, monthData[activeTab].akmal)
          : { merged: monthData[activeTab].akmal, addedCount: 0 };

      const rianRes =
        !targetShift || targetShift === 'rian'
          ? cloneRows(sourceRian, monthData[activeTab].rian)
          : { merged: monthData[activeTab].rian, addedCount: 0 };

      const nextMonth: MonthScheduleData = {
        ...monthData,
        [activeTab]: {
          akmal: akmalRes.merged,
          rian: rianRes.merged,
        },
      };
      const nextStore = { ...store, [selectedMonth]: nextMonth };
      await persistStore(nextStore, true);

      const totalAdded = akmalRes.addedCount + rianRes.addedCount;
      if (totalAdded === 0) {
        showToast(`Semua nama dari ${formatMonthLabel(prevKey)} sudah ada.`);
      } else {
        showToast(
          mode === 'WITH_SCHEDULE'
            ? `${totalAdded} staff + jadwal Masuk/Off diambil dari ${formatMonthLabel(prevKey)}.`
            : `${totalAdded} nama staff (semua Masuk) diambil dari ${formatMonthLabel(prevKey)}.`
        );
      }
    } catch (err) {
      console.error('Error copying from previous month:', err);
      showToast(`Gagal mengambil data dari ${formatMonthLabel(prevKey)}.`);
    } finally {
      setIsCopyingPrevMonth(false);
    }
  };

  const handleCopyMonthSummary = () => {
    const tabMeta = TABS.find(t => t.key === activeTab);
    const lines: string[] = [
      `${tabMeta?.label || 'Jadwal'} - ${formatMonthLabel(selectedMonth)}`,
      '',
    ];

    (['akmal', 'rian'] as ShiftKey[]).forEach(shift => {
      if (shiftFilter !== 'ALL' && shiftFilter !== shift) return;
      const rows = activeTabData[shift];
      lines.push(`Shift ${shift === 'akmal' ? 'Akmal' : 'Rian'} (${rows.length} orang):`);
      DAYS.forEach(d => {
        const masuk = rows.filter(r => r.days[d.key] === 'MASUK').map(r => r.name);
        const off = rows.filter(r => r.days[d.key] === 'OFF').map(r => r.name);
        lines.push(`- ${d.label}: Masuk ${masuk.length} (${masuk.join(', ') || '-'}) | Off ${off.length} (${off.join(', ') || '-'})`);
      });
      lines.push('');
    });

    navigator.clipboard.writeText(lines.join('\n'));
    showToast('Ringkasan jadwal disalin ke clipboard.');
  };

  const visibleRows = useMemo(() => {
    if (shiftFilter === 'akmal') return activeTabData.akmal;
    if (shiftFilter === 'rian') return activeTabData.rian;
    return [...activeTabData.akmal, ...activeTabData.rian];
  }, [activeTabData, shiftFilter]);

  const dailySummary = useMemo(() => {
    return DAYS.map(d => {
      const masuk = visibleRows.filter(r => r.days[d.key] === 'MASUK').length;
      const off = visibleRows.filter(r => r.days[d.key] === 'OFF').length;
      return { ...d, masuk, off };
    });
  }, [visibleRows]);

  const renderShiftSection = (shift: ShiftKey) => {
    const rows = activeTabData[shift];
    const isAkmal = shift === 'akmal';
    const shiftTitle = isAkmal ? 'Shift Akmal' : 'Shift Rian';
    const existingSet = new Set(rows.map(r => r.name.toLowerCase()));
    const availableSuggestions = employeeSuggestions.filter(n => !existingSet.has(n.toLowerCase()));
    const searchQuery = newNames[shift].trim().toLowerCase();
    const filteredSuggestions = searchQuery
      ? availableSuggestions.filter(n => n.toLowerCase().includes(searchQuery))
      : availableSuggestions;
    const visibleDropdownItems = filteredSuggestions.slice(0, 40);

    return (
      <div
        key={shift}
        className={`bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 border-l-4 ${
          isAkmal ? 'border-l-blue-500' : 'border-l-amber-500'
        } rounded-xl flex flex-col`}
      >
        {/* Shift Header + Quick Add */}
        <div className={`px-4 py-3.5 rounded-t-xl border-b border-gray-200 dark:border-gray-800 flex flex-col lg:flex-row lg:items-center justify-between gap-3 ${
          isAkmal ? 'bg-blue-50/40 dark:bg-blue-950/15' : 'bg-amber-50/40 dark:bg-amber-950/15'
        }`}>
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className={`w-2.5 h-2.5 rounded-full ${isAkmal ? 'bg-blue-600' : 'bg-amber-500'} shrink-0`} />
            <h3 className="text-sm sm:text-base font-semibold text-gray-900 dark:text-white">
              {shiftTitle}
            </h3>
            <span className={`px-2 py-0.5 rounded-md text-xs font-medium border tabular-nums ${
              isAkmal
                ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300 border-blue-200/80 dark:border-blue-800/60'
                : 'bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 border-amber-200/80 dark:border-amber-800/60'
            }`}>
              {rows.length} karyawan
            </span>

            {availableSuggestions.length > 0 && (
              <button
                type="button"
                onClick={() => setShowQuickPick(prev => ({ ...prev, [shift]: !prev[shift] }))}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer"
              >
                <Users size={12} />
                <span>Pilih dari Daftar</span>
                {showQuickPick[shift] ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 w-full lg:w-auto flex-wrap sm:flex-nowrap">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleAddEmployee(shift);
                setOpenDropdownShift(null);
              }}
              className="flex items-center gap-2 flex-1 lg:w-auto"
            >
              <div className="relative flex-1 lg:w-64">
                <input
                  type="text"
                  value={newNames[shift]}
                  onFocus={() => {
                    setOpenDropdownShift(shift);
                    setHighlightedIdx(0);
                  }}
                  onBlur={() => setTimeout(() => setOpenDropdownShift(prev => (prev === shift ? null : prev)), 150)}
                  onKeyDown={(e) => {
                    if (e.key === 'ArrowDown') {
                      e.preventDefault();
                      if (openDropdownShift !== shift) {
                        setOpenDropdownShift(shift);
                        setHighlightedIdx(0);
                      } else if (visibleDropdownItems.length > 0) {
                        setHighlightedIdx(prev => (prev + 1) % visibleDropdownItems.length);
                      }
                      return;
                    }
                    if (e.key === 'ArrowUp') {
                      e.preventDefault();
                      if (openDropdownShift !== shift) {
                        setOpenDropdownShift(shift);
                        setHighlightedIdx(Math.max(0, visibleDropdownItems.length - 1));
                      } else if (visibleDropdownItems.length > 0) {
                        setHighlightedIdx(prev => (prev - 1 + visibleDropdownItems.length) % visibleDropdownItems.length);
                      }
                      return;
                    }
                    if (e.key === 'Enter' && openDropdownShift === shift && visibleDropdownItems.length > 0) {
                      const picked = visibleDropdownItems[highlightedIdx];
                      if (picked) {
                        e.preventDefault();
                        handleAddEmployee(shift, picked);
                        setNewNames(prev => ({ ...prev, [shift]: '' }));
                        setHighlightedIdx(0);
                        return;
                      }
                    }
                    if (e.key === 'Escape') {
                      setOpenDropdownShift(null);
                    }
                  }}
                  onChange={(e) => {
                    handleNameInputChange(shift, e.target.value);
                    setOpenDropdownShift(shift);
                    setHighlightedIdx(0);
                  }}
                  placeholder={`Ketik / pilih staff ${shiftTitle}...`}
                  className="w-full h-9 pl-3 pr-8 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs sm:text-sm text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                {newNames[shift] && (
                  <button
                    type="button"
                    onClick={() => {
                      setNewNames(prev => ({ ...prev, [shift]: '' }));
                      setHighlightedIdx(0);
                    }}
                    title="Hapus teks"
                    className="absolute right-2 top-1/2 -translate-y-1/2 p-0.5 rounded-full text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                  >
                    <X size={13} />
                  </button>
                )}

                {/* Custom Clean Searchable Dropdown */}
                {openDropdownShift === shift && availableSuggestions.length > 0 && (
                  <div className="absolute left-0 right-0 top-full mt-1.5 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-40 overflow-hidden">
                    <div className="px-3 py-1.5 bg-gray-50 dark:bg-gray-800/70 border-b border-gray-100 dark:border-gray-800 flex items-center justify-between text-[11px] text-gray-500 dark:text-gray-400">
                      <span>Pilih Staff ({filteredSuggestions.length})</span>
                      <span>↑↓ pilih · Enter tambah</span>
                    </div>
                    <div ref={dropdownListRef} className="max-h-56 overflow-y-auto py-1">
                      {visibleDropdownItems.length === 0 ? (
                        <div className="px-3 py-2.5 text-xs text-gray-400">
                          Tidak ditemukan di daftar. Tekan <b>Enter</b> / klik <b>Tambah</b> untuk menambah "{newNames[shift].trim()}".
                        </div>
                      ) : (
                        visibleDropdownItems.map((name, idx) => {
                          const isHighlighted = idx === highlightedIdx;
                          return (
                            <button
                              key={name}
                              type="button"
                              data-dropdown-idx={idx}
                              onMouseEnter={() => setHighlightedIdx(idx)}
                              onMouseDown={(e) => {
                                e.preventDefault();
                                handleAddEmployee(shift, name);
                                setNewNames(prev => ({ ...prev, [shift]: '' }));
                                setHighlightedIdx(0);
                              }}
                              className={`w-full px-3 py-2 text-left text-xs sm:text-sm flex items-center justify-between gap-2 transition-colors cursor-pointer ${
                                isHighlighted
                                  ? 'bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                                  : 'text-gray-800 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-800/50'
                              }`}
                            >
                              <span className="truncate font-medium">{name}</span>
                              <Plus size={13} className={`shrink-0 ${isHighlighted ? 'text-blue-600 dark:text-blue-400' : 'text-gray-400'}`} />
                            </button>
                          );
                        })
                      )}
                    </div>
                  </div>
                )}
              </div>
              <button
                type="submit"
                disabled={!newNames[shift].trim()}
                className={`h-9 px-3.5 rounded-lg text-white text-xs font-medium transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer disabled:cursor-not-allowed ${
                  isAkmal
                    ? 'bg-blue-600 hover:bg-blue-700 disabled:bg-blue-200/70 dark:disabled:bg-gray-800 disabled:text-blue-700/50 dark:disabled:text-gray-500'
                    : 'bg-amber-600 hover:bg-amber-700 disabled:bg-amber-200/70 dark:disabled:bg-gray-800 disabled:text-amber-800/50 dark:disabled:text-gray-500'
                }`}
              >
                <Plus size={14} />
                <span>Tambah</span>
              </button>
            </form>

            {isBulkDevUnlocked && (
              <button
                type="button"
                onClick={() => {
                  setBulkTargetShift(shift);
                  setIsBulkModalOpen(true);
                }}
                className="h-9 px-3 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <Upload size={13} />
                <span>Paste Massal</span>
              </button>
            )}
          </div>
        </div>

        {/* Quick-pick employee chips */}
        {showQuickPick[shift] && availableSuggestions.length > 0 && (
          <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-800/20 flex flex-wrap items-center gap-1.5">
            <span className="text-xs text-gray-500 dark:text-gray-400 mr-1">Klik untuk tambah ke {shiftTitle}:</span>
            {availableSuggestions.slice(0, 30).map(name => (
              <button
                key={name}
                type="button"
                onClick={() => handleAddEmployee(shift, name)}
                className="px-2.5 py-1 rounded-md text-xs font-medium bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:border-blue-400 hover:text-blue-700 dark:hover:text-blue-300 transition-colors cursor-pointer flex items-center gap-1"
              >
                <Plus size={11} />
                <span>{name}</span>
              </button>
            ))}
          </div>
        )}

        {rows.length === 0 ? (
          <div className="p-8 text-center flex flex-col items-center justify-center gap-3 text-gray-400">
            <div className={`w-10 h-10 rounded-xl flex items-center justify-center ${
              isAkmal ? 'bg-blue-50 dark:bg-blue-950/40 text-blue-500' : 'bg-amber-50 dark:bg-amber-950/40 text-amber-500'
            }`}>
              <UserPlus size={20} />
            </div>
            <div>
              <p className="text-sm text-gray-700 dark:text-gray-300 font-medium">
                Belum ada karyawan di {shiftTitle} ({formatMonthLabel(selectedMonth)})
              </p>
              <p className="text-xs text-gray-400 max-w-md mt-1">
                Ketik nama di kolom kanan atas, pilih dari daftar, atau ambil cepat dari bulan sebelumnya:
              </p>
            </div>
            <div className="flex flex-wrap items-center justify-center gap-2 mt-1">
              <button
                type="button"
                disabled={isCopyingPrevMonth}
                onClick={() => handleCopyFromPreviousMonth('NAMES_ONLY', shift)}
                className="h-8 px-3 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Copy size={12} />
                <span>Ambil Nama dari {formatMonthLabel(getPrevMonthKey(selectedMonth))}</span>
              </button>
              <button
                type="button"
                disabled={isCopyingPrevMonth}
                onClick={() => handleCopyFromPreviousMonth('WITH_SCHEDULE', shift)}
                className={`h-8 px-3 rounded-lg text-xs font-medium text-white transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 ${
                  isAkmal ? 'bg-blue-600 hover:bg-blue-700' : 'bg-amber-600 hover:bg-amber-700'
                }`}
              >
                <Calendar size={12} />
                <span>Ambil Nama + Jadwal Off ({formatMonthLabel(getPrevMonthKey(selectedMonth))})</span>
              </button>
            </div>
          </div>
        ) : (
          <>
            {/* Desktop & Tablet Table */}
            <div className="hidden md:block overflow-x-auto">
              <table className="w-full text-left text-xs sm:text-sm border-collapse">
                <thead>
                  <tr className="bg-gray-50/50 dark:bg-gray-800/30 border-b border-gray-200 dark:border-gray-800 text-gray-500 dark:text-gray-400">
                    <th className="py-2.5 px-4 font-medium w-48 sticky left-0 bg-gray-50 dark:bg-gray-900 z-10">
                      Karyawan
                    </th>
                    {DAYS.map(d => {
                      const masukCount = rows.filter(r => r.days[d.key] === 'MASUK').length;
                      const offCount = rows.filter(r => r.days[d.key] === 'OFF').length;
                      return (
                        <th key={d.key} className="py-2.5 px-2 font-medium text-center min-w-[96px]">
                          <div className="flex flex-col items-center gap-1">
                            <span className="text-gray-800 dark:text-gray-200">{d.label}</span>
                            <div className="flex items-center gap-1 text-[11px] tabular-nums">
                              <span className="text-emerald-700 dark:text-emerald-400 font-medium">{masukCount} M</span>
                              <span className="text-gray-300 dark:text-gray-600">/</span>
                              <span className="text-rose-600 dark:text-rose-400 font-medium">{offCount} Off</span>
                            </div>
                          </div>
                        </th>
                      );
                    })}
                    <th className="py-2.5 px-3 font-medium text-right w-24">Ringkasan</th>
                    <th className="py-2.5 px-3 font-medium text-right w-12"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100 dark:divide-gray-800">
                  {rows.map(row => {
                    const rowOffCount = DAYS.filter(d => row.days[d.key] === 'OFF').length;
                    const rowMasukCount = 7 - rowOffCount;
                    return (
                      <tr key={row.id} className="hover:bg-gray-50/60 dark:hover:bg-gray-800/30 transition-colors">
                        <td className="py-2.5 px-4 font-medium text-gray-900 dark:text-gray-100 sticky left-0 bg-white dark:bg-gray-900 z-10">
                          <span className="truncate block max-w-[180px]" title={row.name}>{row.name}</span>
                        </td>
                        {DAYS.map(d => {
                          const isOff = row.days[d.key] === 'OFF';
                          return (
                            <td key={d.key} className="py-2 px-1.5 text-center">
                              <button
                                type="button"
                                onClick={() => handleToggleDay(shift, row.id, d.key)}
                                title={`Klik untuk ubah ${row.name} (${d.label})`}
                                className={`w-full h-8 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                                  isOff
                                    ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70 hover:bg-rose-100 dark:hover:bg-rose-900/50'
                                    : 'bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60 hover:bg-emerald-100 dark:hover:bg-emerald-900/40'
                                }`}
                              >
                                {isOff ? 'Off' : 'Masuk'}
                              </button>
                            </td>
                          );
                        })}
                        <td className="py-2.5 px-3 text-right text-xs tabular-nums whitespace-nowrap">
                          <span className="text-emerald-700 dark:text-emerald-400 font-medium">{rowMasukCount}M</span>
                          <span className="text-gray-300 dark:text-gray-600 mx-1">·</span>
                          <span className="text-rose-600 dark:text-rose-400 font-medium">{rowOffCount}O</span>
                        </td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeleteEmployee(shift, row.id)}
                            title={`Hapus ${row.name}`}
                            className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/40 rounded-md transition-colors cursor-pointer"
                          >
                            <Trash2 size={14} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile Card View */}
            <div className="md:hidden divide-y divide-gray-100 dark:divide-gray-800">
              {rows.map(row => {
                const rowOffCount = DAYS.filter(d => row.days[d.key] === 'OFF').length;
                const rowMasukCount = 7 - rowOffCount;
                return (
                  <div key={row.id} className="p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-gray-900 dark:text-white truncate">{row.name}</p>
                        <p className="text-xs text-gray-400 tabular-nums">
                          {rowMasukCount} Masuk · {rowOffCount} Off
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => handleDeleteEmployee(shift, row.id)}
                        className="p-1.5 text-gray-400 hover:text-red-600 rounded-md transition-colors cursor-pointer"
                        title={`Hapus ${row.name}`}
                      >
                        <Trash2 size={15} />
                      </button>
                    </div>
                    <div className="grid grid-cols-7 gap-1">
                      {DAYS.map(d => {
                        const isOff = row.days[d.key] === 'OFF';
                        return (
                          <button
                            key={d.key}
                            type="button"
                            onClick={() => handleToggleDay(shift, row.id, d.key)}
                            className={`py-1.5 px-1 rounded-lg border text-center transition-colors cursor-pointer ${
                              isOff
                                ? 'bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border-rose-200 dark:border-rose-800/70'
                                : 'bg-emerald-50/80 dark:bg-emerald-950/30 text-emerald-700 dark:text-emerald-300 border-emerald-200/80 dark:border-emerald-800/60'
                            }`}
                          >
                            <span className="block text-[10px] opacity-80">{d.shortLabel}</span>
                            <span className="block text-[11px] font-medium mt-0.5">{isOff ? 'Off' : 'M'}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>
    );
  };

  return (
    <div className="p-4 sm:p-6 pb-16 sm:pb-24 bg-gray-50/50 dark:bg-gray-950 min-h-full flex flex-col gap-4 sm:gap-5">
      {/* Toast */}
      {toastMsg && (
        <div className="fixed bottom-6 right-6 z-[110] bg-gray-900 text-white px-4 py-2.5 rounded-lg shadow-lg border border-gray-800 flex items-center gap-2 text-xs sm:text-sm font-medium">
          <Check className="w-4 h-4 text-emerald-400" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* Top Header + Month Switcher + Save */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-4 sm:p-5 flex flex-col gap-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2.5 flex-wrap">
              <h2 className="text-lg sm:text-xl font-semibold text-gray-900 dark:text-white">
                Jadwal Off & Shift Picker
              </h2>
              {hasUnsavedChanges && (
                <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-amber-50 dark:bg-amber-950/40 text-amber-700 dark:text-amber-300 border border-amber-200 dark:border-amber-800">
                  Belum disimpan ke server
                </span>
              )}
            </div>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-1">
              Atur jadwal masuk dan off Senin–Minggu per bulan untuk Shift Akmal dan Shift Rian.
            </p>
          </div>

          {/* Month Navigation + Actions */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center bg-blue-50/60 dark:bg-blue-950/30 border border-blue-200/80 dark:border-blue-800/60 rounded-lg p-0.5">
              <button
                type="button"
                onClick={() => setSelectedMonth(prev => shiftMonthKey(prev, -1))}
                title="Bulan sebelumnya"
                className="h-8 w-8 flex items-center justify-center rounded-md text-blue-700 dark:text-blue-300 hover:bg-white dark:hover:bg-gray-800 transition-colors cursor-pointer"
              >
                <ChevronLeft size={16} />
              </button>
              <div className="px-3 flex items-center gap-1.5 text-xs sm:text-sm font-medium text-blue-900 dark:text-blue-200 min-w-[132px] justify-center tabular-nums">
                <Calendar size={14} className="text-blue-600 dark:text-blue-400" />
                <span>{formatMonthLabel(selectedMonth)}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedMonth(prev => shiftMonthKey(prev, 1))}
                title="Bulan berikutnya"
                className="h-8 w-8 flex items-center justify-center rounded-md text-blue-700 dark:text-blue-300 hover:bg-white dark:hover:bg-gray-800 transition-colors cursor-pointer"
              >
                <ChevronRight size={16} />
              </button>
            </div>

            {selectedMonth !== currentMonthKey && (
              <button
                type="button"
                onClick={() => setSelectedMonth(currentMonthKey)}
                className="h-9 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <RotateCcw size={13} />
                <span>Bulan Ini</span>
              </button>
            )}

            <div className="relative">
              <button
                type="button"
                disabled={isCopyingPrevMonth}
                onClick={() => setShowCopyPrevMenu(prev => !prev)}
                onBlur={() => setTimeout(() => setShowCopyPrevMenu(false), 180)}
                title="Ambil data staff atau jadwal dari bulan sebelumnya"
                className="h-9 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                {isCopyingPrevMonth ? <Loader2 size={13} className="animate-spin" /> : <Copy size={13} />}
                <span>Ambil Bulan Lalu</span>
                <ChevronDown size={12} className="text-gray-400" />
              </button>

              {showCopyPrevMenu && (
                <div className="absolute right-0 top-full mt-1.5 w-72 bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl z-40 overflow-hidden py-1">
                  <div className="px-3 py-1.5 bg-gray-50 dark:bg-gray-800/70 border-b border-gray-100 dark:border-gray-800 text-[11px] font-medium text-gray-500 dark:text-gray-400">
                    Ambil dari {formatMonthLabel(getPrevMonthKey(selectedMonth))}
                  </div>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleCopyFromPreviousMonth('NAMES_ONLY');
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer"
                  >
                    <p className="text-xs font-medium text-gray-900 dark:text-white">Ambil Nama Saja (Semua Masuk)</p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">Salin daftar nama saja, semua hari direset ke Masuk</p>
                  </button>
                  <button
                    type="button"
                    onMouseDown={(e) => {
                      e.preventDefault();
                      handleCopyFromPreviousMonth('WITH_SCHEDULE');
                    }}
                    className="w-full px-3.5 py-2.5 text-left hover:bg-blue-50 dark:hover:bg-blue-950/40 transition-colors cursor-pointer border-t border-gray-100 dark:border-gray-800"
                  >
                    <p className="text-xs font-medium text-gray-900 dark:text-white">Ambil Nama + Jadwal Masuk/Off</p>
                    <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5">Salin nama beserta pola hari Masuk & Off bulan lalu</p>
                  </button>
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={handleCopyMonthSummary}
              title="Salin ringkasan jadwal bulan ini"
              className="h-9 px-3 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors flex items-center gap-1.5 cursor-pointer"
            >
              <Users size={13} />
              <span className="hidden sm:inline">Salin Rekap</span>
            </button>

            {isBulkDevUnlocked && (
              <button
                type="button"
                onClick={() => {
                  setBulkTargetShift(shiftFilter === 'rian' ? 'rian' : 'akmal');
                  setIsBulkModalOpen(true);
                }}
                className="h-9 px-3.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer"
              >
                <Upload size={14} />
                <span>Input Massal Staff</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => persistStore(store)}
              disabled={isSaving}
              className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs sm:text-sm font-medium transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
            >
              {isSaving ? <Loader2 size={14} className="animate-spin" /> : <Save size={14} />}
              <span>{isSaving ? 'Menyimpan...' : 'Simpan'}</span>
            </button>
          </div>
        </div>

        {/* 4 Tabs + Shift Filter */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pt-3 border-t border-gray-100 dark:border-gray-800">
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 md:pb-0">
            {TABS.map(tab => {
              const isActive = activeTab === tab.key;
              const tabCount = monthData[tab.key].akmal.length + monthData[tab.key].rian.length;
              return (
                <button
                  key={tab.key}
                  type="button"
                  onClick={() => setActiveTab(tab.key)}
                  className={`px-3.5 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap flex items-center gap-2 cursor-pointer ${
                    isActive
                      ? 'bg-blue-600 text-white'
                      : 'text-gray-600 dark:text-gray-300 bg-gray-100/70 dark:bg-gray-800/60 hover:bg-gray-200/70 dark:hover:bg-gray-800'
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`px-1.5 py-0.5 rounded text-[11px] tabular-nums ${
                      isActive
                        ? 'bg-white/20 text-white'
                        : 'bg-white dark:bg-gray-700 text-gray-500 dark:text-gray-300'
                    }`}
                  >
                    {tabCount}
                  </span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center p-1 bg-gray-100 dark:bg-gray-800 rounded-lg border border-gray-200 dark:border-gray-700 self-start md:self-auto shrink-0">
            {(['ALL', 'akmal', 'rian'] as const).map(s => (
              <button
                key={s}
                type="button"
                onClick={() => setShiftFilter(s)}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer ${
                  shiftFilter === s
                    ? 'bg-white dark:bg-gray-700 text-gray-900 dark:text-white shadow-2xs'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200'
                }`}
              >
                {s === 'ALL' ? 'Semua Shift' : s === 'akmal' ? 'Shift Akmal' : 'Shift Rian'}
              </button>
            ))}
          </div>
        </div>
      </div>

      {tableMissingError && (
        <div className="bg-amber-50 dark:bg-amber-950/30 border border-amber-200 dark:border-amber-800 rounded-xl px-4 py-3 text-xs sm:text-sm text-amber-800 dark:text-amber-300">
          Tabel <code className="font-mono font-medium">leader_off_schedules</code> belum dibuat di Supabase VPS. Jalankan file <code className="font-mono font-medium">create_leader_off_schedules_table.sql</code> di SQL Editor Supabase agar data tersimpan ke database.
        </div>
      )}

      {/* Daily Masuk / Off Strip (Senin - Minggu) */}
      <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-3.5 sm:p-4">
        <div className="flex items-center justify-between mb-2.5">
          <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
            Rekap Harian — {TABS.find(t => t.key === activeTab)?.label} ({shiftFilter === 'ALL' ? 'Semua Shift' : shiftFilter === 'akmal' ? 'Shift Akmal' : 'Shift Rian'})
          </span>
          <span className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">Total {visibleRows.length} karyawan</span>
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2 tabular-nums">
          {dailySummary.map(day => (
            <div
              key={day.key}
              className="px-3 py-2.5 rounded-lg bg-gray-50/80 dark:bg-gray-800/50 border border-gray-200/80 dark:border-gray-800 flex items-center justify-between lg:flex-col lg:items-start lg:gap-1.5"
            >
              <span className="text-xs font-medium text-gray-800 dark:text-gray-200">{day.label}</span>
              <div className="flex items-center gap-1.5 text-[11px]">
                <span className="px-1.5 py-0.5 rounded bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-800/50 font-medium">
                  {day.masuk} Masuk
                </span>
                <span className="px-1.5 py-0.5 rounded bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 border border-rose-200/70 dark:border-rose-800/50 font-medium">
                  {day.off} Off
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Shift Tables */}
      {isLoading ? (
        <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-xl p-12 flex flex-col items-center justify-center gap-2 text-gray-400">
          <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
          <p className="text-sm">Memuat jadwal...</p>
        </div>
      ) : (
        <div className="space-y-4">
          {(shiftFilter === 'ALL' || shiftFilter === 'akmal') && renderShiftSection('akmal')}
          {(shiftFilter === 'ALL' || shiftFilter === 'rian') && renderShiftSection('rian')}
        </div>
      )}

      {/* Footer / Ruang Bawah */}
      <div className="mt-2 pt-4 pb-4 border-t border-gray-200/80 dark:border-gray-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-gray-400 dark:text-gray-500">
        <span>
          {TABS.find(t => t.key === activeTab)?.label} · {formatMonthLabel(selectedMonth)}
        </span>
        <span>Data tersimpan otomatis ke Supabase VPS (leader_off_schedules)</span>
      </div>

      {/* Bulk Staff & Massal Off Modal (devmodenew) - rendered in portal so backdrop covers full viewport */}
      {isBulkModalOpen && createPortal(
        <div className="fixed inset-0 z-[200] bg-black/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-800 rounded-2xl shadow-2xl w-full max-w-xl max-h-[90vh] overflow-hidden flex flex-col">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-800 flex items-center justify-between shrink-0">
              <div>
                <h3 className="text-base font-semibold text-gray-900 dark:text-white">
                  Aksi Massal Staff & Jadwal Off
                </h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
                  Tab aktif: <span className="font-medium text-gray-700 dark:text-gray-200">{TABS.find(t => t.key === activeTab)?.label}</span> · {formatMonthLabel(selectedMonth)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsBulkModalOpen(false)}
                className="p-1.5 rounded-lg text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-800 transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>

            {/* Modal Mode Tabs */}
            <div className="px-5 pt-3 pb-2 border-b border-gray-100 dark:border-gray-800 flex items-center gap-2 shrink-0 bg-gray-50/60 dark:bg-gray-800/30">
              <button
                type="button"
                onClick={() => setBulkModalTab('ADD_STAFF')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  bulkModalTab === 'ADD_STAFF'
                    ? 'bg-blue-600 text-white'
                    : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}
              >
                Tambah Massal Staff
              </button>
              <button
                type="button"
                onClick={() => setBulkModalTab('MASS_OFF')}
                className={`px-3.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  bulkModalTab === 'MASS_OFF'
                    ? 'bg-rose-600 text-white'
                    : 'bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                }`}
              >
                Massal Off / Masuk
              </button>
            </div>

            <div className="p-5 space-y-4 overflow-y-auto flex-1">
              <div>
                <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1.5">
                  Pilih Shift Tujuan
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(['akmal', 'rian'] as ShiftKey[]).map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => {
                        setBulkTargetShift(s);
                        setBulkOffSelectedIds([]);
                      }}
                      className={`h-9 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                        bulkTargetShift === s
                          ? (s === 'akmal'
                              ? 'bg-blue-600 text-white border-blue-600'
                              : 'bg-amber-600 text-white border-amber-600')
                          : 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                    >
                      {s === 'akmal' ? `Shift Akmal (${activeTabData.akmal.length})` : `Shift Rian (${activeTabData.rian.length})`}
                    </button>
                  ))}
                </div>
              </div>

              {bulkModalTab === 'ADD_STAFF' ? (
                <div>
                  <div className="flex items-center justify-between gap-2 mb-1.5">
                    <label className="text-xs font-medium text-gray-600 dark:text-gray-300">
                      Paste Daftar Nama Staff (1 nama per baris atau pisah koma)
                    </label>
                    {bulkStaffText && (
                      <button
                        type="button"
                        onClick={() => setBulkStaffText('')}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      >
                        <X size={12} /> Clear
                      </button>
                    )}
                  </div>
                  <textarea
                    value={bulkStaffText}
                    onChange={(e) => setBulkStaffText(e.target.value)}
                    rows={7}
                    placeholder={'Contoh:\nANDI\nBUDI\nCITRA\nDEWI'}
                    className="w-full p-3 rounded-xl bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-sm text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
                    autoFocus
                  />
                  <div className="flex items-center justify-between mt-1.5 text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                    <span>Mendukung Enter, koma (,), atau titik-koma (;).</span>
                    <span className="font-medium text-blue-600 dark:text-blue-400">
                      {parsedBulkNames.length} nama unik terdeteksi
                    </span>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  {/* Pilih Hari */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-gray-600 dark:text-gray-300">
                        Pilih Hari ({bulkOffDays.length} dipilih)
                      </label>
                      <div className="flex items-center gap-2 text-xs">
                        <button
                          type="button"
                          onClick={() => setBulkOffDays(DAYS.map(d => d.key))}
                          className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                        >
                          Semua Hari
                        </button>
                        {bulkOffDays.length > 0 && (
                          <button
                            type="button"
                            onClick={() => setBulkOffDays([])}
                            className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                          >
                            Reset
                          </button>
                        )}
                      </div>
                    </div>
                    <div className="grid grid-cols-4 sm:grid-cols-7 gap-1.5">
                      {DAYS.map(d => {
                        const selected = bulkOffDays.includes(d.key);
                        return (
                          <button
                            key={d.key}
                            type="button"
                            onClick={() =>
                              setBulkOffDays(prev =>
                                prev.includes(d.key) ? prev.filter(x => x !== d.key) : [...prev, d.key]
                              )
                            }
                            className={`h-8 rounded-lg text-xs font-medium border transition-colors cursor-pointer ${
                              selected
                                ? 'bg-rose-600 text-white border-rose-600'
                                : 'bg-gray-50 dark:bg-gray-800 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700 hover:bg-gray-100 dark:hover:bg-gray-700'
                            }`}
                          >
                            {d.shortLabel}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Pilih Staff */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-medium text-gray-600 dark:text-gray-300">
                        Pilih Staff ({bulkOffSelectedIds.length} / {activeTabData[bulkTargetShift].length})
                      </label>
                      {activeTabData[bulkTargetShift].length > 0 && (
                        <div className="flex items-center gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => setBulkOffSelectedIds(activeTabData[bulkTargetShift].map(r => r.id))}
                            className="text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                          >
                            Pilih Semua
                          </button>
                          {bulkOffSelectedIds.length > 0 && (
                            <button
                              type="button"
                              onClick={() => setBulkOffSelectedIds([])}
                              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 cursor-pointer"
                            >
                              Reset
                            </button>
                          )}
                        </div>
                      )}
                    </div>

                    {activeTabData[bulkTargetShift].length === 0 ? (
                      <div className="p-4 rounded-xl border border-dashed border-gray-200 dark:border-gray-700 text-center text-xs text-gray-400">
                        Belum ada staff di Shift {bulkTargetShift === 'akmal' ? 'Akmal' : 'Rian'}. Tambahkan staff dulu di tab Tambah Massal Staff.
                      </div>
                    ) : (
                      <div className="space-y-3">
                        {/* Paste / Copy Massal Nama Staff */}
                        <div className="p-3 rounded-xl bg-gray-50/70 dark:bg-gray-800/40 border border-gray-200 dark:border-gray-700 space-y-2">
                          <div className="flex items-center justify-between gap-2 flex-wrap">
                            <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                              Paste / Copy Daftar Nama (Otomatis Centang)
                            </span>
                            <div className="flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => {
                                  const rows = activeTabData[bulkTargetShift];
                                  const source = bulkOffSelectedIds.length > 0
                                    ? rows.filter(r => bulkOffSelectedIds.includes(r.id))
                                    : rows;
                                  const text = source.map(r => r.name).join('\n');
                                  navigator.clipboard.writeText(text);
                                  showToast(`${source.length} nama staff disalin.`);
                                }}
                                className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors cursor-pointer"
                              >
                                <Copy size={12} />
                                <span>Copy {bulkOffSelectedIds.length > 0 ? `Terpilih (${bulkOffSelectedIds.length})` : 'Semua'}</span>
                              </button>
                              {bulkOffPasteText && (
                                <button
                                  type="button"
                                  onClick={() => setBulkOffPasteText('')}
                                  className="inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                                >
                                  <X size={12} /> Clear
                                </button>
                              )}
                            </div>
                          </div>
                          <textarea
                            value={bulkOffPasteText}
                            onChange={(e) => {
                              const val = e.target.value;
                              setBulkOffPasteText(val);
                              const pastedNames = val
                                .split(/[\r\n,;]+/)
                                .map(s => s.trim().toLowerCase())
                                .filter(Boolean);
                              if (pastedNames.length > 0) {
                                const pastedSet = new Set(pastedNames);
                                const matchedIds = activeTabData[bulkTargetShift]
                                  .filter(r => pastedSet.has(r.name.trim().toLowerCase()))
                                  .map(r => r.id);
                                setBulkOffSelectedIds(matchedIds);
                              }
                            }}
                            rows={3}
                            placeholder={'Paste nama staff di sini (pisah Enter / koma) untuk langsung mencentang...'}
                            className="w-full p-2.5 rounded-lg bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 text-xs text-gray-900 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y"
                          />
                        </div>

                        {/* Checkbox Grid */}
                        <div className="max-h-40 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-xl p-2 grid grid-cols-2 sm:grid-cols-3 gap-1.5 bg-gray-50/50 dark:bg-gray-800/30">
                        {activeTabData[bulkTargetShift].map(row => {
                          const checked = bulkOffSelectedIds.includes(row.id);
                          return (
                            <label
                              key={row.id}
                              className={`flex items-center gap-2 px-2.5 py-1.5 rounded-lg border text-xs cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-rose-50 dark:bg-rose-950/40 border-rose-300 dark:border-rose-700 text-rose-800 dark:text-rose-200 font-medium'
                                  : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700'
                              }`}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setBulkOffSelectedIds(prev => [...prev, row.id]);
                                  } else {
                                    setBulkOffSelectedIds(prev => prev.filter(id => id !== row.id));
                                  }
                                }}
                                className="rounded text-rose-600 focus:ring-rose-500 w-3.5 h-3.5 shrink-0 cursor-pointer"
                              />
                              <span className="truncate">{row.name}</span>
                            </label>
                          );
                        })}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            <div className="px-5 py-3.5 border-t border-gray-200 dark:border-gray-800 bg-gray-50/70 dark:bg-gray-800/40 flex items-center justify-end gap-2 shrink-0 flex-wrap">
              <button
                type="button"
                onClick={() => setIsBulkModalOpen(false)}
                className="h-9 px-4 rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors cursor-pointer"
              >
                Tutup
              </button>
              {bulkModalTab === 'ADD_STAFF' ? (
                <button
                  type="button"
                  onClick={handleBulkAddStaff}
                  disabled={parsedBulkNames.length === 0}
                  className="h-9 px-4 rounded-lg bg-blue-600 hover:bg-blue-700 disabled:opacity-50 text-white text-xs font-medium transition-colors flex items-center gap-1.5 cursor-pointer disabled:cursor-not-allowed tabular-nums"
                >
                  <Plus size={14} />
                  <span>Tambahkan ({parsedBulkNames.length} Staff)</span>
                </button>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={() => handleApplyBulkStatus('MASUK')}
                    disabled={bulkOffDays.length === 0 || bulkOffSelectedIds.length === 0}
                    className="h-9 px-3.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed tabular-nums"
                  >
                    Set Masuk ({bulkOffSelectedIds.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => handleApplyBulkStatus('OFF')}
                    disabled={bulkOffDays.length === 0 || bulkOffSelectedIds.length === 0}
                    className="h-9 px-4 rounded-lg bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white text-xs font-medium transition-colors cursor-pointer disabled:cursor-not-allowed tabular-nums"
                  >
                    Set Off ({bulkOffSelectedIds.length})
                  </button>
                </>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}
    </div>
  );
};
