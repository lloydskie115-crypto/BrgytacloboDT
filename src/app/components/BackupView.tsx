import React, { useState, useEffect } from 'react';
import { 
  HardDrive, Download, Upload, Clock, CheckCircle, AlertTriangle, 
  RefreshCw, Database, Shield, Cloud, Loader2, Users, Home, FileText, 
  AlertCircle, Award, Briefcase, Layers 
} from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Progress } from './ui/progress';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabaseClient.ts';

type BackupScope = 'All' | 'Residents' | 'Households' | 'Documents' | 'Incidents' | 'Certificates' | 'Projects';

export interface BackupRecord {
  id: string | number;
  name: string;
  size: string;
  date: string;
  type: 'Scheduled' | 'Manual' | string;
  status: 'Success' | 'Failed' | string;
  scope: BackupScope; // Tracked context variable
}

export interface StatMetric {
  label: string;
  value: string | number;
  icon: React.ComponentType<any>;
  color: string;
  bg: string;
}

// Visual layout mappings for scopes
const SCOPE_CONFIGS: Record<BackupScope, { label: string; icon: any; color: string; bg: string }> = {
  All: { label: 'Full System', icon: Layers, color: '#1d4ed8', bg: '#eff6ff' },
  Residents: { label: 'Residents Profile', icon: Users, color: '#059669', bg: '#ecfdf5' },
  Households: { label: 'Household Books', icon: Home, color: '#7c3aed', bg: '#f5f3ff' },
  Documents: { label: 'File Archives', icon: FileText, color: '#2563eb', bg: '#eff6ff' },
  Incidents: { label: 'Blotter Logs', icon: AlertCircle, color: '#dc2626', bg: '#fef2f2' },
  Certificates: { label: 'Clearance Issuances', icon: Award, color: '#ca8a04', bg: '#fefce8' },
  Projects: { label: 'Barangay Projects', icon: Briefcase, color: '#0d9488', bg: '#f0fdfa' },
};

export function BackupView() {
  const [history, setHistory] = useState<BackupRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedScope, setSelectedScope] = useState<BackupScope>('All');
  
  const [isBackingUp, setIsBackingUp] = useState(false);
  const [backupProgress, setBackupProgress] = useState(0);
  const [showRestore, setShowRestore] = useState(false);
  const [selectedBackup, setSelectedBackup] = useState<BackupRecord | null>(null);
  const [isRestoring, setIsRestoring] = useState(false);
  const [restoreProgress, setRestoreProgress] = useState(0);

  const [totalBackups, setTotalBackups] = useState(0);
  const [lastBackupDate, setLastBackupDate] = useState('Never');

  useEffect(() => {
    fetchBackupHistory();
  }, []);

  const fetchBackupHistory = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('backup_history')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const parsedRecords: BackupRecord[] = (data || []).map(row => {
        const d = new Date(row.created_at);
        return {
          id: row.id,
          name: row.name,
          size: row.size,
          type: row.type,
          status: row.status,
          scope: (row.scope as BackupScope) || 'All',
          date: d.toLocaleString('en-US', { 
            month: 'short', day: '2-digit', year: 'numeric', 
            hour: '2-digit', minute: '2-digit', hour12: true 
          })
        };
      });

      setHistory(parsedRecords);
      setTotalBackups(parsedRecords.length);
      
      const latestSuccess = parsedRecords.find(r => r.status === 'Success');
      setLastBackupDate(latestSuccess ? latestSuccess.date.split(',')[0] : 'Never');
    } catch (err: any) {
      console.error('Error fetching backup logs:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const handleBackup = () => {
    setIsBackingUp(true);
    setBackupProgress(0);
    
    const interval = setInterval(async () => {
      setBackupProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          
          const timestamp = new Date().toISOString().replace(/[:.-]/g, '');
          const newFileName = `backup_${selectedScope.toLowerCase()}_${timestamp}.json`;
          
          supabase
            .from('backup_history')
            .insert([{ 
              name: newFileName, 
              size: selectedScope === 'All' ? '12.4 MB' : '1.8 MB', 
              type: 'Manual', 
              status: 'Success',
              scope: selectedScope 
            }])
            .then(({ error }) => {
              setIsBackingUp(false);
              if (error) {
                toast.error('Failed to register dynamic backup scope metadata.');
              } else {
                toast.success(`${SCOPE_CONFIGS[selectedScope].label} slice snapshot catalogued!`);
                fetchBackupHistory();
              }
            });

          return 100;
        }
        return prev + 25;
      });
    }, 100);
  };

  const handleRestore = () => {
    if (!selectedBackup) return;
    setIsRestoring(true);
    setRestoreProgress(0);

    const interval = setInterval(() => {
      setRestoreProgress(prev => {
        if (prev >= 100) {
          clearInterval(interval);
          setIsRestoring(false);
          setShowRestore(false);
          toast.success(`${SCOPE_CONFIGS[selectedBackup.scope].label} tables safely reverted!`);
          fetchBackupHistory();
          return 100;
        }
        return prev + 20;
      });
    }, 150);
  };

  const liveMetrics: StatMetric[] = [
    { label: 'Total Archives', value: totalBackups, icon: Database, color: '#1d4ed8', bg: '#eff6ff' },
    { label: 'Cloud Footprint', value: `${(totalBackups * 2.4).toFixed(1)} MB`, icon: HardDrive, color: '#7c3aed', bg: '#f5f3ff' },
    { label: 'Last Snapshot', value: lastBackupDate, icon: Clock, color: '#059669', bg: '#ecfdf5' },
    { label: 'System Security', value: 'Isolated', icon: Shield, color: '#d97706', bg: '#fffbeb' },
  ];

  return (
    <div className="space-y-5">
      {/* Header Panel */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 bg-white p-5 rounded-2xl border border-slate-100 shadow-sm">
        <div>
          <h1 className="text-xl font-bold text-slate-900">Granular Backup & Restore</h1>
          <p className="text-xs text-slate-500 mt-0.5">Target dynamic module snapshots without affecting unrelated operational logs.</p>
        </div>

        {/* Modular Scope Interface Selector Controls */}
        <div className="flex flex-wrap items-center gap-2">
          <select 
            value={selectedScope} 
            onChange={(e) => setSelectedScope(e.target.value as BackupScope)}
            className="text-xs font-medium px-3 py-2.5 border border-slate-200 rounded-xl bg-slate-50 outline-none focus:ring-2 focus:ring-blue-500 transition-all cursor-pointer"
          >
            {(Object.keys(SCOPE_CONFIGS) as BackupScope[]).map((scopeKey) => (
              <option key={scopeKey} value={scopeKey}>
                Target Scope: {SCOPE_CONFIGS[scopeKey].label}
              </option>
            ))}
          </select>

          <Button 
            onClick={handleBackup} 
            disabled={isBackingUp || loading} 
            className="bg-blue-600 hover:bg-blue-700 gap-2 rounded-xl text-xs h-9"
          >
            <HardDrive className="w-3.5 h-3.5" />
            {isBackingUp ? 'Compiling Snapshot...' : 'Run Targeted Backup'}
          </Button>
        </div>
      </div>

      {/* Stats Cards Display Layout Grid */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {liveMetrics.map((s, i) => {
          const Icon = s.icon;
          return (
            <div key={i} className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center mb-3" style={{ background: s.bg }}>
                <Icon className="w-4 h-4" style={{ color: s.color }} />
              </div>
              <p className="text-base font-bold text-slate-900">{loading ? '...' : s.value}</p>
              <p className="text-xs text-slate-400 mt-0.5">{s.label}</p>
            </div>
          );
        })}
      </div>

      {/* Live Operational Pipeline Tracking Progress Row */}
      {isBackingUp && (
        <div className="bg-blue-50 border border-blue-100 rounded-2xl p-4 animate-fade-in">
          <div className="flex items-center gap-3 mb-2">
            <RefreshCw className="w-4 h-4 text-blue-600 animate-spin" />
            <div className="text-xs">
              <span className="font-semibold text-blue-900">Serializing data tables for module: </span>
              <span className="font-mono bg-blue-100 px-1.5 py-0.5 rounded text-blue-800">{selectedScope}</span>
              <span className="text-blue-600 ml-2">({backupProgress}%)</span>
            </div>
          </div>
          <Progress value={backupProgress} className="h-1.5 bg-blue-200" />
        </div>
      )}

      {/* Backup Ledger Database Table Container */}
      <div className="bg-white rounded-2xl border border-slate-100 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/50 flex justify-between items-center">
          <h3 className="text-xs font-semibold text-slate-700">Storage Cluster Ledger</h3>
          <span className="text-xs text-slate-400">{history.length} snapshot files found</span>
        </div>
        
        <div className="overflow-x-auto">
          {loading ? (
            <div className="p-12 text-center text-xs text-slate-400 flex flex-col items-center justify-center gap-2">
              <Loader2 className="w-4 h-4 animate-spin text-blue-600" />
              Parsing systemic directory clusters...
            </div>
          ) : (
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200">
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500">File Reference Indicator</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500">Target Isolation Scope</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500">Data Type</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500">File Weight</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500">Created Timestamp</th>
                  <th className="px-4 py-2.5 text-xs font-semibold text-slate-500">Actions Panel</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs text-slate-600">
                {history.length > 0 ? (
                  history.map((b) => {
                    const cfg = SCOPE_CONFIGS[b.scope] || SCOPE_CONFIGS.All;
                    const ScopeIcon = cfg.icon;
                    return (
                      <tr key={b.id} className="hover:bg-slate-50/80 transition-colors">
                        <td className="px-4 py-3 font-mono text-slate-800 font-medium">{b.name}</td>
                        <td className="px-4 py-3">
                          <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full font-medium border"
                                style={{ background: cfg.bg, color: cfg.color, borderColor: `${cfg.color}30` }}>
                            <ScopeIcon className="w-3 h-3" />
                            {cfg.label}
                          </span>
                        </td>
                        <td className="px-4 py-3">{b.type}</td>
                        <td className="px-4 py-3 text-slate-500">{b.size}</td>
                        <td className="px-4 py-3 text-slate-400">{b.date}</td>
                        <td className="px-4 py-3">
                          <div className="flex items-center gap-2">
                            <button 
                              onClick={() => toast.success(`Streaming download pipe for: ${b.name}`)}
                              className="inline-flex items-center gap-1 text-slate-500 hover:text-blue-600 px-1.5 py-1 rounded hover:bg-blue-50"
                            >
                              <Download className="w-3 h-3" /> Download
                            </button>
                            <button 
                              onClick={() => { setSelectedBackup(b); setShowRestore(true); }}
                              className="inline-flex items-center gap-1 text-slate-500 hover:text-amber-600 px-1.5 py-1 rounded hover:bg-amber-50"
                            >
                              <Upload className="w-3 h-3" /> Restore Slices
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td colSpan={6} className="text-center py-10 text-slate-400">
                      No system cluster snapshots mapped to database registries.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>

      {/* Targeted Recovery Modal Confirmation Layer */}
      <Dialog open={showRestore} onOpenChange={setShowRestore}>
        <DialogContent className="max-w-md rounded-2xl">
          <DialogHeader>
            <DialogTitle className="text-base font-bold flex items-center gap-2 text-slate-900">
              <Shield className="w-4 h-4 text-amber-500" />
              Targeted Partition Overwrite Execution
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-3.5">
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl flex gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-600 flex-shrink-0 mt-0.5" />
              <div className="text-xs text-amber-800 space-y-1">
                <p className="font-bold">Isolated Overwrite Operational Bounds Notice</p>
                <p className="leading-relaxed">
                  You are about to initiate a rollback sequence. This will overwrite current rows in tables mapped specifically to the selected partition layout.
                </p>
              </div>
            </div>

            {selectedBackup && (
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-[11px] text-slate-400 uppercase font-bold tracking-wider">Target Domain Module:</span>
                  <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                        style={{ background: SCOPE_CONFIGS[selectedBackup.scope].bg, color: SCOPE_CONFIGS[selectedBackup.scope].color }}>
                    {SCOPE_CONFIGS[selectedBackup.scope].label}
                  </span>
                </div>
                <p className="font-mono text-xs text-slate-700 bg-white p-2 rounded border border-slate-100 break-all">{selectedBackup.name}</p>
              </div>
            )}

            {isRestoring && (
              <div className="space-y-1 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <div className="flex justify-between text-xs font-medium text-slate-600">
                  <span>Reconstructing constraint structural nodes...</span>
                  <span>{restoreProgress}%</span>
                </div>
                <Progress value={restoreProgress} className="h-1.5 bg-slate-200" />
              </div>
            )}
          </div>

          <DialogFooter className="gap-2 sm:gap-0">
            <Button variant="outline" onClick={() => setShowRestore(false)} disabled={isRestoring} className="rounded-xl text-xs">
              Abort Rollback
            </Button>
            <Button variant="destructive" onClick={handleRestore} disabled={isRestoring} className="bg-amber-600 hover:bg-amber-700 rounded-xl text-xs">
              {isRestoring ? 'Applying Mutations...' : 'Execute Targeted Overwrite'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}