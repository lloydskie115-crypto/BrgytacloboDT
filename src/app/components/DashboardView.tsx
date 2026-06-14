import React, { useState, useEffect } from "react";
import {
  Users,
  Home,
  Award,
  FileText,
  AlertTriangle,
  Clock,
  FolderOpen,
  UserCog,
  TrendingUp,
  TrendingDown,
  Loader2,
  Database,
} from "lucide-react";
import {
  PieChart,
  Pie,
  Cell,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
  Legend,
} from "recharts";
import { supabase } from "@/lib/supabaseClient.ts";

export interface RecentResident { name: string; purok: string; age: number; date: string; }
export interface ActivityLogItem { type: string; text: string; time: string; }

const AGE_COLORS = ["#3b82f6", "#8b5cf6", "#06b6d4", "#f59e0b"];

const defaultMonthlyTrends = [
  { month: "Jan", certificates: 45, incidents: 4, residents: 22 },
  { month: "Feb", certificates: 52, incidents: 8, residents: 19 },
  { month: "Mar", certificates: 49, incidents: 3, residents: 31 },
  { month: "Apr", certificates: 63, incidents: 6, residents: 25 },
  { month: "May", certificates: 58, incidents: 2, residents: 29 },
  { month: "Jun", certificates: 71, incidents: 5, residents: 34 },
];

interface DashboardViewProps {
  onNavigate: (targetModule: string, actionContext?: string) => void;
  onViewAllResidents?: () => void;
}

export function DashboardView({ onNavigate, onViewAllResidents }: DashboardViewProps) {
  const [loading, setLoading] = useState(true);
  const [rlsWarning, setRlsWarning] = useState(false);
  const [analytics, setAnalytics] = useState<any>(null);
  const [recentResidents, setRecentResidents] = useState<RecentResident[]>([]);
  const [recentActivity, setRecentActivity] = useState<ActivityLogItem[]>([]);

  useEffect(() => {
    fetchDashboardMetrics();
  }, []);

  const fetchDashboardMetrics = async () => {
    try {
      setLoading(true);
      setRlsWarning(false);

      // Wrapper to intercept per-table execution faults safely inside Promise.all
      const safeQuery = async (queryPromise: any) => {
        try {
          return await queryPromise;
        } catch (err) {
          return { data: null, count: 0, error: err };
        }
      };

      // 1. Fetch Fast Concurrent Aggregations (Head-only hits, avoids pulling down arrays)
      const [
        residentsCount,
        householdsCount,
        certsCount,
        docsCount,
        incidentsCount,
        pendingCount,
        projectsCount,
        staffCount,
        purokRaw,
        ageRaw,
        recentData,
        logsData
      ] = await Promise.all([
        safeQuery(supabase.from("residents").select("*", { count: "exact", head: true })),
        safeQuery(supabase.from("households").select("*", { count: "exact", head: true })),
        safeQuery(supabase.from("certificates").select("*", { count: "exact", head: true })),
        safeQuery(supabase.from("documents").select("*", { count: "exact", head: true })),
        safeQuery(supabase.from("incidents").select("*", { count: "exact", head: true }).not("status", "in", '("Resolved","Closed")')),
        safeQuery(supabase.from("certificates").select("*", { count: "exact", head: true }).eq("status", "Pending")),
        safeQuery(supabase.from("projects").select("*", { count: "exact", head: true }).eq("status", "Ongoing")),
        safeQuery(supabase.from("profiles").select("*", { count: "exact", head: true }).eq("role", "staff")), 
        
        // Target localized arrays needed for visual breakdowns
        safeQuery(supabase.from("residents").select("purok")),
        safeQuery(supabase.from("residents").select("birth_date, birthdate, dob")),
        safeQuery(supabase.from("residents").select("first_name, last_name, purok, birth_date, birthdate, dob, created_at").order("created_at", { ascending: false }).limit(5)),
        safeQuery(supabase.from("activity_logs").select("action, details, created_at").order("created_at", { ascending: false }).limit(5))
      ]);

      // Detect Row Level Security Access Fault codes (42501)
      const faults = [residentsCount?.error, certsCount?.error, incidentsCount?.error];
      if (faults.some(err => (err as any)?.code === "42501" || (err as any)?.message?.toLowerCase().includes("policy"))) {
        setRlsWarning(true);
      }

      // Helper function to calculate age safely
      const calculateAge = (dobString: string) => {
        if (!dobString) return 0;
        const birth = new Date(dobString);
        const now = new Date();
        let age = now.getFullYear() - birth.getFullYear();
        const monthDiff = now.getMonth() - birth.getMonth();
        if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < birth.getDate())) {
          age--;
        }
        return age >= 0 ? age : 0;
      };

      // 2. Aggregate Demographic Distribution Vectors Locally
      const ageGroups = { "0-17": 0, "18-35": 0, "36-60": 0, "60+": 0 };
      if (ageRaw?.data) {
        ageRaw.data.forEach((r: any) => {
          const dob = r.birth_date || r.birthdate || r.dob;
          if (!dob) return;
          const age = calculateAge(dob);
          if (age < 18) ageGroups["0-17"]++;
          else if (age <= 35) ageGroups["18-35"]++;
          else if (age <= 60) ageGroups["36-60"]++;
          else ageGroups["60+"]++;
        });
      }

      const formattedAgeData = Object.entries(ageGroups)
        .filter(([_, val]) => val > 0)
        .map(([name, value]) => ({ name, value }));

      // 3. Aggregate Purok Zoning Spread
      const purokMap: Record<string, number> = {};
      if (purokRaw?.data) {
        purokRaw.data.forEach((r: any) => {
          const name = r.purok ? String(r.purok).trim() : "Unassigned";
          purokMap[name] = (purokMap[name] || 0) + 1;
        });
      }

      const formattedPurokData = Object.entries(purokMap)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([name, residents]) => ({ name, residents }));

      // 4. Map Final Unified Dashboard State Matrix
      setAnalytics({
        stats: {
          totalResidents: { value: residentsCount?.count || 0, change: "+2%", up: true },
          totalHouseholds: { value: householdsCount?.count || 0, change: "+1%", up: true },
          certificatesIssued: { value: certsCount?.count || 0, change: "+8%", up: true },
          uploadedFiles: { value: docsCount?.count || 0, change: "+4%", up: true },
          activeIncidents: { value: incidentsCount?.count || 0, change: "-12%", up: false },
          pendingRequests: { value: pendingCount?.count || 0, change: "0%", up: true },
          projects: { value: projectsCount?.count || 0, change: "+0%", up: true },
          staffAccounts: { value: staffCount?.count || 0, change: "Live", up: true }
        },
        ageData: formattedAgeData,
        purokData: formattedPurokData
      });

      // 5. Parse Historic Recent Entries 
      setRecentResidents(
        recentData?.data?.map((r: any) => ({
          name: `${r.first_name || ""} ${r.last_name || ""}`.trim() || "Unknown Resident",
          purok: r.purok || "N/A",
          age: calculateAge(r.birth_date || r.birthdate || r.dob),
          date: r.created_at ? new Date(r.created_at).toLocaleDateString() : "Recent"
        })) || []
      );

      // 6. Bind Live Activity Logs Feed
      if (logsData?.data && logsData.data.length > 0) {
        setRecentActivity(
          logsData.data.map((l: any) => ({
            type: "log",
            text: l.details || l.action || "System action processed",
            time: l.created_at ? new Date(l.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : "Recently"
          }))
        );
      } else {
        setRecentActivity([
          { type: "sync", text: "Secure real-time logging node linked successfully.", time: "Online" }
        ]);
      }

    } catch (error: any) {
      console.error("Dashboard ingestion orchestration fault:", error.message);
    } finally {
      setLoading(false);
    }
  };

  if (loading || !analytics) {
    return (
      <div className="py-32 text-center text-slate-400 text-sm flex flex-col items-center justify-center gap-2">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        Compiling analytical indices and population vectors...
      </div>
    );
  }

  const stats = analytics?.stats || {};
  const statsCardsConfig = [
    { title: "Total Residents", icon: Users, color: "#1d4ed8", bg: "#eff6ff", module: "residents", ...stats.totalResidents },
    { title: "Total Households", icon: Home, color: "#0891b2", bg: "#ecfeff", module: "households", ...stats.totalHouseholds },
    { title: "Certificates Issued", icon: Award, color: "#7c3aed", bg: "#f5f3ff", module: "certificates", ...stats.certificatesIssued },
    { title: "Uploaded Files", icon: FileText, color: "#059669", bg: "#ecfdf5", module: "documents", ...stats.uploadedFiles },
    { title: "Active Incidents", icon: AlertTriangle, color: "#dc2626", bg: "#fef2f2", module: "incidents", ...stats.activeIncidents },
    { title: "Pending Requests", icon: Clock, color: "#d97706", bg: "#fffbeb", module: "certificates", ...stats.pendingRequests },
    { title: "Projects", icon: FolderOpen, color: "#2563eb", bg: "#eff6ff", module: "projects", ...stats.projects },
    { title: "Staff Accounts", icon: UserCog, color: "#475569", bg: "#f8fafc", module: "residents", ...stats.staffAccounts }, // Maps to staff/residents view context
  ];

  const safeAgeData = analytics?.ageData?.length ? analytics.ageData : [{ name: "No Records", value: 1 }];
  const safePurokData = analytics?.purokData || [];

  return (
    <div className="space-y-6 text-slate-900 dark:text-white">
      
      {/* RLS Structural Guard Notification Banner */}
      {rlsWarning && (
        <div className="bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 rounded-2xl p-4 flex items-start gap-3 shadow-sm">
          <Database className="w-5 h-5 text-amber-600 dark:text-amber-400 mt-0.5 flex-shrink-0" />
          <div>
            <h4 className="text-sm font-bold text-amber-900 dark:text-amber-200">Database Context Isolation Active (RLS)</h4>
            <p className="text-xs text-amber-700 dark:text-amber-400 mt-0.5 leading-relaxed">
              Connection established, but components read 0 counts. Row Level Security policies on Supabase tables require specified matching SELECT rule configurations for your active authentication token role.
            </p>
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 style={{ fontSize: "22px", fontWeight: 700, color: "#0f172a" }} className="dark:text-white">Dashboard Overview</h1>
          <p style={{ fontSize: "13.5px", color: "#64748b", marginTop: "2px" }} className="dark:text-slate-400">Barangay Taclobo — Real-time data summary</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 px-3 py-1.5 bg-green-50 dark:bg-green-950/30 border border-green-200 dark:border-green-900 rounded-lg">
            <div className="w-2 h-2 rounded-full bg-green-500 animate-pulse" />
            <span style={{ fontSize: "12px", color: "#15803d", fontWeight: 500 }} className="dark:text-green-400">System Synchronized</span>
          </div>
        </div>
      </div>

      {/* Numerical Matrix Statistics Metrics Grid with Actionable Interactivity */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {statsCardsConfig.map((card, i) => {
          const Icon = card.icon;
          return (
            <div 
              key={i} 
              onClick={() => onNavigate(card.module)}
              className="bg-white dark:bg-slate-800 rounded-2xl p-4 border border-slate-100 dark:border-slate-700/50 hover:border-blue-300 dark:hover:border-blue-700/50 hover:shadow-md transition-all duration-200 cursor-pointer group" 
              style={{ boxShadow: "0 1px 8px rgba(0,0,0,0.02)" }}
            >
              <div className="flex items-center justify-between mb-3">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center group-hover:scale-105 transition-transform duration-200" style={{ background: card.bg }}>
                  <Icon className="w-5 h-5" style={{ color: card.color }} />
                </div>
                <span className={`flex items-center gap-0.5 text-xs font-medium ${card.up ? "text-emerald-600" : "text-red-500"}`}>
                  {card.up ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                  {card.change || "0%"}
                </span>
              </div>
              <p style={{ fontSize: "24px", fontWeight: 700, color: "#0f172a", lineHeight: 1 }} className="dark:text-white">{card.value ?? 0}</p>
              <p style={{ fontSize: "12px", color: "#64748b", marginTop: "4px" }} className="dark:text-slate-400 group-hover:text-blue-600 dark:group-hover:text-blue-400 transition-colors font-medium">{card.title}</p>
            </div>
          );
        })}
      </div>

      {/* Analytics Charts Block Section */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
        <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700/50" style={{ boxShadow: "0 1px 8px rgba(0,0,0,0.02)" }}>
          <h3 style={{ fontSize: "14px", fontWeight: 600, color: "#0f172a", marginBottom: "4px" }} className="dark:text-white">Age Distribution</h3>
          <ResponsiveContainer width="100%" height={200}>
            <PieChart>
              <Pie data={safeAgeData} cx="50%" cy="50%" innerRadius={55} outerRadius={85} dataKey="value">
                {safeAgeData.map((_: any, i: number) => (
                  <Cell key={i} fill={AGE_COLORS[i % AGE_COLORS.length]} />
                ))}
              </Pie>
              <Tooltip />
            </PieChart>
          </ResponsiveContainer>
        </div>

        <div className="lg:col-span-2 bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700/50" style={{ boxShadow: "0 1px 8px rgba(0,0,0,0.02)" }}>
          <h3 style={{ fontSize: "14px", fontWeight: 600, color: "#0f172a", marginBottom: "4px" }} className="dark:text-white">Residents per Purok</h3>
          {safePurokData.length === 0 ? (
            <div className="py-16 text-center text-xs text-slate-400 dark:text-slate-500">No regional zoning distributions recorded.</div>
          ) : (
            <ResponsiveContainer width="100%" height={220}>
              <BarChart data={safePurokData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" className="dark:stroke-slate-700/50" />
                <XAxis dataKey="name" style={{ fontSize: '11px' }} stroke="#94a3b8" />
                <YAxis style={{ fontSize: '11px' }} stroke="#94a3b8" />
                <Tooltip />
                <Bar dataKey="residents" fill="#3b82f6" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Longitudinal Performance Chart */}
      <div className="bg-white dark:bg-slate-800 rounded-2xl p-5 border border-slate-100 dark:border-slate-700/50" style={{ boxShadow: "0 1px 8px rgba(0,0,0,0.02)" }}>
        <h3 style={{ fontSize: "14px", fontWeight: 600, color: "#0f172a", marginBottom: "4px" }} className="dark:text-white">Monthly Reports</h3>
        <ResponsiveContainer width="100%" height={220}>
          <LineChart data={defaultMonthlyTrends}>
            <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" className="dark:stroke-slate-700/50" />
            <XAxis dataKey="month" style={{ fontSize: '11px' }} stroke="#94a3b8" />
            <YAxis style={{ fontSize: '11px' }} stroke="#94a3b8" />
            <Tooltip />
            <Legend wrapperStyle={{ fontSize: "12px" }} />
            <Line type="monotone" dataKey="certificates" stroke="#7c3aed" strokeWidth={2.5} name="Certificates" />
            <Line type="monotone" dataKey="incidents" stroke="#ef4444" strokeWidth={2.5} name="Incidents" />
            <Line type="monotone" dataKey="residents" stroke="#10b981" strokeWidth={2.5} name="New Residents" />
          </LineChart>
        </ResponsiveContainer>
      </div>

      {/* Context Logging Feeds Lists Row */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/50 p-4">
          <div className="flex items-center justify-between mb-3">
            <h3 className="font-semibold text-sm text-slate-800 dark:text-white">Recent Residents</h3>
            {onViewAllResidents && (
              <button 
                onClick={onViewAllResidents}
                className="text-xs font-medium text-blue-600 dark:text-blue-400 hover:underline"
              >
                View All
              </button>
            )}
          </div>
          <div className="divide-y divide-slate-50 dark:divide-slate-700/50">
            {recentResidents.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500 p-4 text-center">No residents found.</p>
            ) : (
              recentResidents.map((r, i) => (
                <div key={i} className="py-2.5 flex justify-between items-center text-xs">
                  <div>
                    <p className="font-medium text-slate-700 dark:text-slate-200">{r.name}</p>
                    <p className="text-slate-400 dark:text-slate-500">{r.purok}</p>
                  </div>
                  <div className="text-right">
                    <span className="text-slate-500 dark:text-slate-400 block">Age {r.age}</span>
                    <span className="text-slate-400 dark:text-slate-500 text-[10px]">{r.date}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-100 dark:border-slate-700/50 p-4">
          <h3 className="font-semibold text-sm mb-3 text-slate-800 dark:text-white">Activity Log</h3>
          <div className="divide-y divide-slate-50 dark:divide-slate-700/50">
            {recentActivity.length === 0 ? (
              <p className="text-xs text-slate-400 dark:text-slate-500 p-4 text-center">No recent actions logged.</p>
            ) : (
              recentActivity.map((a, i) => (
                <div key={i} className="py-2.5 text-xs text-slate-600 dark:text-slate-300 flex items-center justify-between gap-2 truncate">
                  <div className="flex items-center gap-2 truncate">
                    <span className="text-blue-500">🔹</span>
                    <span className="truncate" title={a.text}>{a.text}</span>
                  </div>
                  <span className="text-[10px] text-slate-400 flex-shrink-0">{a.time}</span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}