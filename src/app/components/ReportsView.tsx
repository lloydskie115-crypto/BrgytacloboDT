import React, { useState, useEffect } from 'react';
import { Download, Users, Home, Award, AlertTriangle, FolderOpen, TrendingUp, Loader2 } from 'lucide-react';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, LineChart, Line, PieChart, Pie, Cell, Legend } from 'recharts';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabaseClient.ts';

const reportCards = [
  { title: 'Resident Report', desc: 'Complete list with demographics', icon: Users, color: '#1d4ed8', bg: '#eff6ff' },
  { title: 'Household Report', desc: 'Household data summary', icon: Home, color: '#0891b2', bg: '#ecfeff' },
  { title: 'Certificate Report', desc: 'All issued certificates', icon: Award, color: '#7c3aed', bg: '#f5f3ff' },
  { title: 'Incident Report', desc: 'Blotter and incident summary', icon: AlertTriangle, color: '#dc2626', bg: '#fef2f2' },
  { title: 'Project Report', desc: 'Budget and project status', icon: FolderOpen, color: '#d97706', bg: '#fffbeb' },
  { title: 'Annual Report', desc: 'Comprehensive annual summary', icon: TrendingUp, color: '#059669', bg: '#ecfdf5' },
];

interface MonthlyResidentData {
  month: string;
  added: number;
  removed: number;
}

interface CertTypeData {
  name: string;
  value: number;
  color: string;
}

interface IncidentData {
  month: string;
  incidents: number;
}

const CustomTooltip = ({ active, payload, label }: any) => {
  if (active && payload && payload.length) {
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-3 shadow-lg">
        <p style={{ fontSize: '12px', fontWeight: 600, color: '#1e293b' }}>{label}</p>
        {payload.map((p: any, i: number) => (
          <p key={i} style={{ fontSize: '12px', color: p.color }}>{p.name}: <strong>{p.value}</strong></p>
        ))}
      </div>
    );
  }
  return null;
};

const RADIAN = Math.PI / 180;
const renderLabel = ({ cx, cy, midAngle, innerRadius, outerRadius, percent }: any) => {
  if (percent < 0.05) return null;
  const r = innerRadius + (outerRadius - innerRadius) * 0.5;
  const x = cx + r * Math.cos(-midAngle * RADIAN);
  const y = cy + r * Math.sin(-midAngle * RADIAN);
  return (
    <text x={x} y={y} fill="white" textAnchor="middle" dominantBaseline="central" style={{ fontSize: '11px', fontWeight: 700 }}>
      {`${(percent * 100).toFixed(0)}%`}
    </text>
  );
};

const MONTHS_ARRAY = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const CHART_COLORS = ['#3b82f6', '#10b981', '#f59e0b', '#8b5cf6', '#ec4899', '#06b6d4'];

export function ReportsView() {
  const [yearFilter, setYearFilter] = useState('2026');
  const [loading, setLoading] = useState(true);
  
  const [monthlyResidents, setMonthlyResidents] = useState<MonthlyResidentData[]>([]);
  const [certByType, setCertByType] = useState<CertTypeData[]>([]);
  const [incidentsByMonth, setIncidentsByMonth] = useState<IncidentData[]>([]);

  useEffect(() => {
    fetchAnalyticsData();
  }, [yearFilter]);

  const fetchAnalyticsData = async () => {
    try {
      setLoading(true);
      
      const startOfYear = `${yearFilter}-01-01T00:00:00Z`;
      const endOfYear = `${yearFilter}-12-31T23:59:59Z`;

      // 1. Fetch Residents
      const { data: residents, error: resError } = await supabase
        .from('residents')
        .select('created_at, status')
        .gte('created_at', startOfYear)
        .lte('created_at', endOfYear);
      if (resError) throw resError;

      // 2. Fetch Certificates (FIXED: targeting your real column 'type')
      const { data: certs, error: certError } = await supabase
        .from('certificates')
        .select('type')
        .gte('created_at', startOfYear)
        .lte('created_at', endOfYear);
      if (certError) throw certError;

      // 3. Fetch Incidents
      const { data: incidents, error: incError } = await supabase
        .from('incidents')
        .select('created_at')
        .gte('created_at', startOfYear)
        .lte('created_at', endOfYear);
      if (incError) throw incError;

      // --- Aggregation Processors ---

      // Process Residents
      const residentMap = MONTHS_ARRAY.map(m => ({ month: m, added: 0, removed: 0 }));
      residents?.forEach(r => {
        const date = new Date(r.created_at);
        const mIndex = date.getMonth();
        if (r.status === 'Inactive' || r.status === 'Deceased') {
          residentMap[mIndex].removed += 1;
        } else {
          residentMap[mIndex].added += 1;
        }
      });
      setMonthlyResidents(residentMap);

      // Process Certificates Distribution (Using c.type)
      const certCounts: Record<string, number> = {};
      certs?.forEach(c => {
        const typeName = c.type || 'Other';
        certCounts[typeName] = (certCounts[typeName] || 0) + 1;
      });
      const mappedCerts = Object.keys(certCounts).map((key, index) => ({
        name: key,
        value: certCounts[key],
        color: CHART_COLORS[index % CHART_COLORS.length]
      }));
      setCertByType(mappedCerts);

      // Process Incidents
      const incidentMap = MONTHS_ARRAY.map(m => ({ month: m, incidents: 0 }));
      incidents?.forEach(i => {
        const date = new Date(i.created_at);
        const mIndex = date.getMonth();
        incidentMap[mIndex].incidents += 1;
      });
      setIncidentsByMonth(incidentMap);

    } catch (error: any) {
      toast.error(error.message || 'Error sync aggregates.');
    } finally {
      setLoading(false);
    }
  };

  const handleExport = (format: string, report: string) => {
    toast.success(`Exporting ${report} as ${format}...`);
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#0f172a' }}>Reports & Analytics</h1>
          <p style={{ fontSize: '13.5px', color: '#64748b', marginTop: '2px' }}>Generate and export barangay reports</p>
        </div>
        <div className="flex gap-2">
          <select value={yearFilter} onChange={e => setYearFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-xl bg-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            {['2026', '2025', '2024', '2023'].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
      </div>

      {/* Report cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
        {reportCards.map((r, i) => {
          const Icon = r.icon;
          return (
            <div key={i} className="bg-white rounded-2xl p-5 border border-slate-100 hover:shadow-md transition-all"
              style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
              <div className="flex items-start justify-between mb-4">
                <div className="w-10 h-10 rounded-xl flex items-center justify-center" style={{ background: r.bg }}>
                  <Icon className="w-5 h-5" style={{ color: r.color }} />
                </div>
                <div className="flex gap-1">
                  <button onClick={() => handleExport('PDF', r.title)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-red-50 text-red-600 hover:bg-red-100 transition-colors"
                    style={{ fontSize: '11px', fontWeight: 600 }}>
                    <Download className="w-3 h-3" /> PDF
                  </button>
                  <button onClick={() => handleExport('Excel', r.title)}
                    className="flex items-center gap-1 px-2 py-1 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors"
                    style={{ fontSize: '11px', fontWeight: 600 }}>
                    <Download className="w-3 h-3" /> Excel
                  </button>
                </div>
              </div>
              <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a' }}>{r.title}</h4>
              <p style={{ fontSize: '12.5px', color: '#94a3b8', marginTop: '4px' }}>{r.desc}</p>
            </div>
          );
        })}
      </div>

      {/* Charts Engine layout mapping */}
      {loading ? (
        <div className="bg-white rounded-2xl p-24 text-center border border-slate-100 text-slate-400 text-sm flex flex-col items-center justify-center gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
          Aggregating dashboard structural data components...
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          
          {/* Monthly resident distribution bar chart */}
          <div className="bg-white rounded-2xl p-5 border border-slate-100" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>Monthly Resident Movement</h3>
                <p style={{ fontSize: '12px', color: '#94a3b8' }}>New registrations vs removals</p>
              </div>
              <button onClick={() => handleExport('PDF', 'Monthly Residents')}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors">
                <Download className="w-4 h-4" />
              </button>
            </div>
            {monthlyResidents.some(r => r.added > 0 || r.removed > 0) ? (
              <ResponsiveContainer width="100%" height={220}>
                <BarChart data={monthlyResidents} margin={{ top: 0, right: 0, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="added" fill="#3b82f6" radius={[4, 4, 0, 0]} name="Added" />
                  <Bar dataKey="removed" fill="#f87171" radius={[4, 4, 0, 0]} name="Removed" />
                </BarChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[220px] flex items-center justify-center text-sm text-slate-400">No data records available for {yearFilter}</div>
            )}
          </div>

          {/* Certificates distribution breakdown donut chart */}
          <div className="bg-white rounded-2xl p-5 border border-slate-100" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>Certificates by Type</h3>
                <p style={{ fontSize: '12px', color: '#94a3b8' }}>Distribution of issued certificates</p>
              </div>
              <button onClick={() => handleExport('PDF', 'Certificates')}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors">
                <Download className="w-4 h-4" />
              </button>
            </div>
            {certByType.length > 0 ? (
              <>
                <ResponsiveContainer width="100%" height={180}>
                  <PieChart>
                    <Pie data={certByType} cx="50%" cy="50%" innerRadius={55} outerRadius={80}
                      labelLine={false} label={renderLabel} dataKey="value">
                      {certByType.map((e, i) => <Cell key={i} fill={e.color} />)}
                    </Pie>
                    <Tooltip />
                  </PieChart>
                </ResponsiveContainer>
                <div className="grid grid-cols-3 gap-2 mt-2">
                  {certByType.map((c, i) => (
                    <div key={i} className="flex items-center gap-1.5 min-w-0">
                      <div className="w-2.5 h-2.5 rounded-sm flex-shrink-0" style={{ background: c.color }} />
                      <span className="text-[11px] text-[#64748b] truncate">{c.name}: <strong>{c.value}</strong></span>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <div className="h-[202px] flex items-center justify-center text-sm text-slate-400">No certificate documents found for {yearFilter}</div>
            )}
          </div>

          {/* Incidents timeline trend mapping */}
          <div className="lg:col-span-2 bg-white rounded-2xl p-5 border border-slate-100" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
            <div className="flex items-center justify-between mb-4">
              <div>
                <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>Monthly Incident Trend</h3>
                <p style={{ fontSize: '12px', color: '#94a3b8' }}>Number of incidents filed per month</p>
              </div>
              <button onClick={() => handleExport('Excel', 'Incident Trend')}
                className="p-1.5 rounded-lg hover:bg-slate-100 text-slate-400 transition-colors">
                <Download className="w-4 h-4" />
              </button>
            </div>
            {incidentsByMonth.some(i => i.incidents > 0) ? (
              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={incidentsByMonth} margin={{ top: 0, right: 10, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis dataKey="month" tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <YAxis tick={{ fontSize: 11, fill: '#94a3b8' }} />
                  <Tooltip content={<CustomTooltip />} />
                  <Line type="monotone" dataKey="incidents" stroke="#ef4444" strokeWidth={2.5} dot={{ fill: '#ef4444', r: 3 }} name="Incidents" />
                </LineChart>
              </ResponsiveContainer>
            ) : (
              <div className="h-[200px] flex items-center justify-center text-sm text-slate-400">No recorded blotter metrics registered in {yearFilter}</div>
            )}
          </div>

        </div>
      )}
    </div>
  );
}