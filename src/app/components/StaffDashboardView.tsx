import React, { useState, useEffect } from 'react';
import { 
  Users, Home, FileText, Award, AlertTriangle, Briefcase, 
  Clock, CheckCircle, Calendar, Loader2, Database 
} from 'lucide-react';
import { 
  BarChart, Bar, LineChart, Line, 
  XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer 
} from 'recharts';
import { supabase } from '@/lib/supabaseClient';

interface StaffDashboardViewProps {
  onNavigate: (targetModule: string, actionContext?: string) => void;
}

export function StaffDashboardView({ onNavigate }: StaffDashboardViewProps) {
  const [currentDateTime] = useState(new Date());
  const [loading, setLoading] = useState(true);
  const [rlsWarning, setRlsWarning] = useState(false);
  
  const [stats, setStats] = useState({
    totalResidents: 0,
    totalHouseholds: 0,
    certificatesToday: 0,
    pendingRequests: 0,
    uploadedDocuments: 0,
    openIncidents: 0,
    activeProjects: 0,
    recentActivities: 0
  });

  const [residentsByPurok, setResidentsByPurok] = useState<any[]>([]);
  const [certificateRequests, setCertificateRequests] = useState<any[]>([]);

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const fetchDashboardData = async () => {
    try {
      setLoading(true);
      setRlsWarning(false);
      const todayIso = new Date().toISOString().split('T')[0];

      // Helper inline wrapper to catch table-level faults cleanly within Promise.all
      const safeQuery = async (queryPromise: any) => {
        try {
          return await queryPromise;
        } catch (err) {
          return { data: null, count: 0, error: err };
        }
      };

      // 1. Fetch Dynamic Counter Totals concurrently
      const [
        residentsCount, 
        householdsCount, 
        certsToday, 
        pendingCerts, 
        docsCount, 
        incidentsCount, 
        projectsCount, 
        logsCount
      ] = await Promise.all([
        safeQuery(supabase.from('residents').select('*', { count: 'exact', head: true })),
        safeQuery(supabase.from('households').select('*', { count: 'exact', head: true })),
        safeQuery(supabase.from('certificates').select('*', { count: 'exact', head: true }).gte('created_at', todayIso)),
        safeQuery(supabase.from('certificates').select('*', { count: 'exact', head: true }).eq('status', 'Pending')),
        safeQuery(supabase.from('documents').select('*', { count: 'exact', head: true })),
        safeQuery(supabase.from('incidents').select('*', { count: 'exact', head: true }).not('status', 'in', '("Resolved","Closed")')),
        safeQuery(supabase.from('projects').select('*', { count: 'exact', head: true }).eq('status', 'Ongoing')),
        safeQuery(supabase.from('activity_logs').select('*', { count: 'exact', head: true }))
      ]);

      // 🔍 STAFF DASHBOARD METRIC DIAGNOSTIC LOGS
      console.log("--- STAFF DASHBOARD METRICS DEBUGGER ---");
      console.log("Residents Table Log:", { count: residentsCount?.count, error: residentsCount?.error });
      console.log("Households Table Log:", { count: householdsCount?.count, error: householdsCount?.error });
      console.log("Pending Certs Table Log:", { count: pendingCerts?.count, error: pendingCerts?.error });
      console.log("Incidents Table Log:", { count: incidentsCount?.count, error: incidentsCount?.error });
      console.log("Activity Logs Table Log:", { count: logsCount?.count, error: logsCount?.error });

      // Check across primary payloads if Postgres returned an explicit RLS Policy or Access Violation Error Code (42501)
      const primaryErrors = [residentsCount?.error, householdsCount?.error, pendingCerts?.error];
      const hasRlsFault = primaryErrors.some(err => (err as any)?.code === '42501' || (err as any)?.message?.toLowerCase().includes('policy'));
      
      if (hasRlsFault) {
        setRlsWarning(true);
        console.warn("⚠️ SYSTEM DETECTED RLS BLOCKS: Data arrays returned blank due to active Row Level Security settings lacking valid target user SELECT policies.");
      }

      setStats({
        totalResidents: residentsCount?.count || 0,
        totalHouseholds: householdsCount?.count || 0,
        certificatesToday: certsToday?.count || 0,
        pendingRequests: pendingCerts?.count || 0,
        uploadedDocuments: docsCount?.count || 0,
        openIncidents: incidentsCount?.count || 0,
        activeProjects: projectsCount?.count || 0,
        recentActivities: logsCount?.count || 0
      });

      // 2. Aggregate Population by Purok Breakdown
      const { data: purokData, error: purokError } = await supabase.from('residents').select('purok');
      if (purokError) {
        console.error("Purok Aggregation Query Error:", purokError.message);
      } else if (purokData && purokData.length > 0) {
        const purokMap: Record<string, number> = {};
        purokData.forEach(r => {
          const purokName = r.purok ? String(r.purok).trim() : 'Unassigned';
          purokMap[purokName] = (purokMap[purokName] || 0) + 1;
        });
        
        const formattedPurok = Object.keys(purokMap).sort().map(key => ({
          name: key,
          residents: purokMap[key]
        }));
        setResidentsByPurok(formattedPurok);
      } else {
        setResidentsByPurok([]);
      }

      // 3. Document/Certificates Monthly Time-Series Analytics
      const { data: certTimeData, error: certError } = await supabase.from('certificates').select('created_at');
      if (certError) {
        console.error("Certificate History Query Error:", certError.message);
      } else if (certTimeData && certTimeData.length > 0) {
        const monthMap: Record<string, number> = {};
        const shortMonths = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
        const currentMonthIdx = new Date().getMonth();
        
        // Initialize past 5 operational months with clear baseline zero structures
        for (let i = 4; i >= 0; i--) {
          const idx = (currentMonthIdx - i + 12) % 12;
          monthMap[shortMonths[idx]] = 0;
        }

        certTimeData.forEach(c => {
          if (c.created_at) {
            const m = new Date(c.created_at).toLocaleDateString('en-US', { month: 'short' });
            if (monthMap[m] !== undefined) {
              monthMap[m] = monthMap[m] + 1;
            }
          }
        });

        const formattedMonths = Object.keys(monthMap).map(m => ({ 
          month: m, 
          requests: monthMap[m] 
        }));
        setCertificateRequests(formattedMonths);
      } else {
        setCertificateRequests([]);
      }

    } catch (err: any) {
      console.error("Supabase Dashboard synchronization failed:", err.message);
    } finally {
      setLoading(false);
    }
  };

  const analyticsCards = [
    { title: 'Total Residents', value: stats.totalResidents, icon: Users, color: 'bg-blue-600 text-white', module: 'residents' },
    { title: 'Total Households', value: stats.totalHouseholds, icon: Home, color: 'bg-emerald-600 text-white', module: 'households' },
    { title: 'Certificates Today', value: stats.certificatesToday, icon: Award, color: 'bg-purple-600 text-white', module: 'certificates' },
    { title: 'Pending Requests', value: stats.pendingRequests, icon: Clock, color: 'bg-amber-500 text-white', module: 'certificates' },
    { title: 'Uploaded Documents', value: stats.uploadedDocuments, icon: FileText, color: 'bg-indigo-600 text-white', module: 'documents' },
    { title: 'Open Incidents', value: stats.openIncidents, icon: AlertTriangle, color: 'bg-rose-600 text-white', module: 'incidents' },
    { title: 'Active Projects', value: stats.activeProjects, icon: Briefcase, color: 'bg-teal-600 text-white', module: 'projects' },
    { title: 'Recent Activities', value: stats.recentActivities, icon: CheckCircle, color: 'bg-sky-600 text-white', module: 'residents' },
  ];

  const formatDateTime = (date: Date) => {
    return date.toLocaleDateString('en-US', {
      weekday: 'long', year: 'numeric', month: 'long', day: 'numeric',
    });
  };

  if (loading) {
    return (
      <div className="py-32 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-medium text-slate-500">Connecting to Supabase Database Cluster...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      
      {/* Row Level Security Dynamic System Warning Banner */}
      {rlsWarning && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-start gap-3 shadow-sm">
          <Database className="w-5 h-5 text-amber-600 mt-0.5 flex-shrink-0" />
          <div>
            <h4 className="text-sm font-bold text-amber-900">Database Context Empty (RLS Active)</h4>
            <p className="text-xs text-amber-700 mt-0.5 leading-relaxed">
              Supabase connected successfully, but returned 0 rows. This means table <strong>Row Level Security (RLS)</strong> is enabled, but no matching Access Policy exists yet to allow your active authenticated session role to read data records.
            </p>
          </div>
        </div>
      )}

      {/* Header Section */}
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-slate-200">
        <div className="flex items-center justify-between flex-wrap gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900 mb-1">Welcome Back, Staff</h1>
            <div className="flex items-center gap-3 flex-wrap">
              <p className="text-sm font-semibold text-blue-700">System Operator</p>
              <span className="text-slate-300">•</span>
              <div className="flex items-center gap-1.5 text-sm text-slate-500">
                <Calendar className="w-4 h-4 text-slate-400" />
                <span>{formatDateTime(currentDateTime)}</span>
              </div>
              <span className="px-2.5 py-0.5 bg-blue-50 text-blue-700 rounded-full text-xs font-semibold tracking-wider">
                STAFF ACCESS
              </span>
            </div>
          </div>
          <div className="text-left md:text-right">
            <p className="text-xs text-slate-400 font-medium uppercase tracking-wider">Database Link Mode</p>
            <p className="text-sm font-bold text-emerald-600 flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
              Live Synchronized
            </p>
          </div>
        </div>
      </div>

      {/* Analytics Metric Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {analyticsCards.map((card, index) => {
          const Icon = card.icon;
          return (
            <div
              key={index}
              onClick={() => onNavigate(card.module)}
              className="bg-white rounded-xl p-5 shadow-sm border border-slate-200 hover:border-blue-300 hover:shadow-md transition-all cursor-pointer group"
            >
              <div className="flex items-center justify-between mb-3">
                <div className={`w-10 h-10 ${card.color} rounded-lg flex items-center justify-center group-hover:scale-105 transition-transform`}>
                  <Icon className="w-5 h-5" />
                </div>
              </div>
              <h3 className="text-2xl font-bold text-slate-900 tracking-tight mb-0.5">{card.value}</h3>
              <p className="text-xs font-medium text-slate-500 uppercase tracking-wider">{card.title}</p>
            </div>
          );
        })}
      </div>

      {/* Dynamic Visual Graph Canvas layout */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Residents per Purok */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">Demographic Spread</h3>
            <p className="text-xs text-slate-400">Total verified residents mapped per Purok zone</p>
          </div>
          {residentsByPurok.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center border border-dashed border-slate-200 rounded-xl bg-slate-50">
              <p className="text-sm text-slate-400 font-medium">No registration records found.</p>
              <p className="text-xs text-slate-400 mt-1">Make sure records exist and table RLS policies allow selection access.</p>
            </div>
          ) : (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={residentsByPurok} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip cursor={{ fill: '#f8fafc' }} />
                  <Bar dataKey="residents" fill="#2563eb" radius={[6, 6, 0, 0]} maxBarSize={45} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>

        {/* Certificate Requests per Month */}
        <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">Document Issuance Index</h3>
            <p className="text-xs text-slate-400">Monthly breakdown tracking processed clearance certifications</p>
          </div>
          {certificateRequests.length === 0 ? (
            <div className="py-20 flex flex-col items-center justify-center border border-dashed border-slate-200 rounded-xl bg-slate-50">
              <p className="text-sm text-slate-400 font-medium">No system clearance logs handled yet.</p>
              <p className="text-xs text-slate-400 mt-1">Data points appear once generated document timestamps fall in current ranges.</p>
            </div>
          ) : (
            <div className="h-[300px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={certificateRequests} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" vertical={false} />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                  <Tooltip />
                  <Line type="monotone" dataKey="requests" stroke="#7c3aed" strokeWidth={2.5} dot={{ r: 4, strokeWidth: 2 }} activeDot={{ r: 6 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}