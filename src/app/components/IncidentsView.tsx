import React, { useState, useEffect } from 'react';
import { Plus, Search, Eye, AlertTriangle, Clock, CheckCircle, XCircle, ChevronLeft, ChevronRight, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabaseClient.ts';

type Priority = 'Low' | 'Medium' | 'High' | 'Critical';
type IncStatus = 'Pending' | 'Under Investigation' | 'Resolved' | 'Closed';

type Incident = {
  id: number;
  blotterNo: string;
  title: string;
  complainant: string;
  respondent: string;
  purok: string;
  priority: Priority;
  status: IncStatus;
  date: string;
  description: string;
};

const PriorityBadge = ({ priority }: { priority: Priority }) => {
  const styles: Record<Priority, string> = {
    Low: 'bg-slate-100 text-slate-600 border border-slate-200',
    Medium: 'bg-amber-50 text-amber-700 border border-amber-200',
    High: 'bg-orange-50 text-orange-700 border border-orange-200',
    Critical: 'bg-red-50 text-red-700 border border-red-200',
  };
  const dots: Record<Priority, string> = { Low: 'bg-slate-400', Medium: 'bg-amber-500', High: 'bg-orange-500', Critical: 'bg-red-600' };
  return (
    <span className={`flex items-center gap-1.5 px-2 py-0.5 rounded-full w-fit ${styles[priority]}`} style={{ fontSize: '11.5px', fontWeight: 500 }}>
      <span className={`w-1.5 h-1.5 rounded-full ${dots[priority]}`} />
      {priority}
    </span>
  );
};

const StatusBadge = ({ status }: { status: IncStatus }) => {
  const styles: Record<IncStatus, string> = {
    'Pending': 'bg-amber-50 text-amber-700 border border-amber-200',
    'Under Investigation': 'bg-blue-50 text-blue-700 border border-blue-200',
    'Resolved': 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    'Closed': 'bg-slate-100 text-slate-600 border border-slate-200',
  };
  const icons: Record<IncStatus, React.ElementType> = {
    'Pending': Clock,
    'Under Investigation': AlertTriangle,
    'Resolved': CheckCircle,
    'Closed': XCircle,
  };
  const Icon = icons[status];
  return (
    <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full w-fit ${styles[status]}`} style={{ fontSize: '11.5px', fontWeight: 500 }}>
      <Icon className="w-3 h-3" />
      {status}
    </span>
  );
};

const emptyForm = { title: '', complainant: '', respondent: '', purok: 'Purok 1', priority: 'Low' as Priority, description: '' };

export function IncidentsView() {
  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [priorityFilter, setPriorityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [showAdd, setShowAdd] = useState(false);
  const [showDetail, setShowDetail] = useState(false);
  const [selected, setSelected] = useState<Incident | null>(null);
  const [form, setForm] = useState(emptyForm);
  const PER_PAGE = 6;

  useEffect(() => {
    fetchIncidents();
  }, []);

  const fetchIncidents = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('incidents')
        .select('*')
        .order('id', { ascending: false });

      if (error) throw error;

      const mappedData: Incident[] = (data || []).map((item: any) => ({
        id: item.id,
        blotterNo: item.blotter_no,
        title: item.title,
        complainant: item.complainant,
        respondent: item.respondent,
        purok: item.purok,
        priority: item.priority as Priority,
        status: item.status as IncStatus,
        date: new Date(item.created_at).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        }),
        description: item.description,
      }));

      setIncidents(mappedData);
    } catch (error: any) {
      toast.error(error.message || 'Error pulling incident directory data.');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!form.title || !form.complainant || !form.description) {
      toast.error('Please input all mandatory form attributes.');
      return;
    }

    try {
      setSubmitting(true);
      const computedBlotterNo = `BLT-2026-${String(incidents.length + 1).padStart(3, '0')}`;

      const { error } = await supabase
        .from('incidents')
        .insert([{
          blotter_no: computedBlotterNo,
          title: form.title,
          complainant: form.complainant,
          respondent: form.respondent || 'Unknown',
          purok: form.purok,
          priority: form.priority,
          status: 'Pending',
          description: form.description
        }]);

      if (error) throw error;

      toast.success('Incident report filed successfully');
      setShowAdd(false);
      setForm(emptyForm);
      fetchIncidents();
    } catch (error: any) {
      toast.error(error.message || 'Could not commit transaction to ledger.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (id: number, targetStatus: IncStatus) => {
    try {
      const { error } = await supabase
        .from('incidents')
        .update({ status: targetStatus })
        .eq('id', id);

      if (error) throw error;

      toast.success(`Status updated to ${targetStatus}`);
      if (selected && selected.id === id) {
        setSelected({ ...selected, status: targetStatus });
      }
      fetchIncidents();
    } catch (error: any) {
      toast.error(error.message || 'Failed processing workflow modification update.');
    }
  };

  const filtered = incidents.filter(i => {
    const q = search.toLowerCase();
    const match = !search || i.title.toLowerCase().includes(q) || i.blotterNo.toLowerCase().includes(q) || i.complainant.toLowerCase().includes(q);
    return match && (priorityFilter === 'All' || i.priority === priorityFilter) && (statusFilter === 'All' || i.status === statusFilter);
  });

  const totalPages = Math.ceil(filtered.length / PER_PAGE) || 1;
  const paged = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);

  const summaryCards = [
    { label: 'Total Incidents', value: incidents.length, color: '#1d4ed8', bg: '#eff6ff', icon: AlertTriangle },
    { label: 'Pending', value: incidents.filter(i => i.status === 'Pending').length, color: '#d97706', bg: '#fffbeb', icon: Clock },
    { label: 'Under Investigation', value: incidents.filter(i => i.status === 'Under Investigation').length, color: '#7c3aed', bg: '#f5f3ff', icon: AlertTriangle },
    { label: 'Resolved', value: incidents.filter(i => i.status === 'Resolved').length, color: '#059669', bg: '#ecfdf5', icon: CheckCircle },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#0f172a' }}>Incident / Blotter</h1>
          <p style={{ fontSize: '13.5px', color: '#64748b', marginTop: '2px' }}>
            {loading ? 'Refreshing case index...' : `${filtered.length} incidents found`}
          </p>
        </div>
        <Button onClick={() => setShowAdd(true)} className="bg-blue-600 hover:bg-blue-700 gap-2 rounded-xl">
          <Plus className="w-4 h-4" /> File Incident
        </Button>
      </div>

      {/* Summary Panels */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {summaryCards.map((c, i) => {
          const Icon = c.icon;
          return (
            <div key={i} className="bg-white rounded-2xl p-4 border border-slate-100 hover:shadow-md transition-all"
              style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
              <div className="flex items-center gap-3 mb-2">
                <div className="w-9 h-9 rounded-xl flex items-center justify-center" style={{ background: c.bg }}>
                  <Icon className="w-4 h-4" style={{ color: c.color }} />
                </div>
                <p style={{ fontSize: '26px', fontWeight: 700, color: c.color }}>{loading ? '...' : c.value}</p>
              </div>
              <p style={{ fontSize: '12.5px', color: '#64748b' }}>{c.label}</p>
            </div>
          );
        })}
      </div>

      {/* Query Filters */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by title, blotter number, complainant..."
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div className="flex gap-2">
            {[
              ['Priority', priorityFilter, setPriorityFilter, ['All', 'Low', 'Medium', 'High', 'Critical']],
              ['Status', statusFilter, setStatusFilter, ['All', 'Pending', 'Under Investigation', 'Resolved', 'Closed']]
            ].map(([label, val, setter, opts]) => (
              <select key={label as string} value={val as string}
                onChange={e => { (setter as any)(e.target.value); setPage(1); }}
                className="px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                {(opts as string[]).map(o => <option key={o}>{o === 'All' ? `${label}: All` : o}</option>)}
              </select>
            ))}
          </div>
        </div>
      </div>

      {/* Data Render Grid Grid Table */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                {['Blotter No.', 'Incident Title', 'Complainant', 'Purok', 'Priority', 'Status', 'Date', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left" style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-sm text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto text-slate-300 mb-1" />
                    Synchronizing live database records...
                  </td>
                </tr>
              ) : paged.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-sm text-slate-400">
                    No incident records found.
                  </td>
                </tr>
              ) : (
                paged.map(inc => (
                  <tr key={inc.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#1d4ed8', fontFamily: 'monospace' }}>{inc.blotterNo}</span>
                    </td>
                    <td className="px-4 py-3">
                      <p style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{inc.title}</p>
                      <p style={{ fontSize: '11.5px', color: '#94a3b8' }}>vs. {inc.respondent}</p>
                    </td>
                    <td className="px-4 py-3" style={{ fontSize: '13px', color: '#374151' }}>{inc.complainant}</td>
                    <td className="px-4 py-3" style={{ fontSize: '13px', color: '#374151' }}>{inc.purok}</td>
                    <td className="px-4 py-3"><PriorityBadge priority={inc.priority} /></td>
                    <td className="px-4 py-3"><StatusBadge status={inc.status} /></td>
                    <td className="px-4 py-3" style={{ fontSize: '12.5px', color: '#64748b' }}>{inc.date}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => { setSelected(inc); setShowDetail(true); }}
                          className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-colors">
                          <Eye className="w-4 h-4" />
                        </button>
                        {inc.status === 'Pending' && (
                          <button onClick={() => updateStatus(inc.id, 'Under Investigation')}
                            className="px-2 py-1 rounded-lg bg-blue-50 text-blue-600 hover:bg-blue-100 transition-colors"
                            style={{ fontSize: '11px', fontWeight: 500 }}>
                            Investigate
                          </button>
                        )}
                        {inc.status === 'Under Investigation' && (
                          <button onClick={() => updateStatus(inc.id, 'Resolved')}
                            className="px-2 py-1 rounded-lg bg-emerald-50 text-emerald-600 hover:bg-emerald-100 transition-colors"
                            style={{ fontSize: '11px', fontWeight: 500 }}>
                            Resolve
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination Controls */}
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-100">
          <p style={{ fontSize: '12.5px', color: '#94a3b8' }}>
            Showing {filtered.length > 0 ? Math.min((page - 1) * PER_PAGE + 1, filtered.length) : 0}–{Math.min(page * PER_PAGE, filtered.length)} of {filtered.length}
          </p>
          <div className="flex items-center gap-1">
            <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
              className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40 text-slate-600">
              <ChevronLeft className="w-4 h-4" />
            </button>
            {Array.from({ length: totalPages }, (_, i) => (
              <button key={i + 1} onClick={() => setPage(i + 1)}
                className={`w-8 h-8 rounded-lg text-sm ${page === i + 1 ? 'bg-blue-600 text-white' : 'hover:bg-slate-100 text-slate-600'}`}>{i + 1}</button>
            ))}
            <button onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages}
              className="p-1.5 rounded-lg hover:bg-slate-100 disabled:opacity-40 text-slate-600">
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Submission Dialog Window */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>File Incident Report</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Incident Title</label>
              <input value={form.title} onChange={e => setForm({ ...form, title: e.target.value })}
                placeholder="Brief description of incident"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Complainant</label>
                <input value={form.complainant} onChange={e => setForm({ ...form, complainant: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Respondent</label>
                <input value={form.respondent} onChange={e => setForm({ ...form, respondent: e.target.value })}
                  placeholder="Unknown if not identified"
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              {[
                ['Purok', 'purok', ['Purok 1', 'Purok 2', 'Purok 3', 'Purok 4', 'Purok 5', 'Purok 6', 'Purok 7', 'Purok 8']],
                ['Priority', 'priority', ['Low', 'Medium', 'High', 'Critical']]
              ].map(([label, key, opts]) => (
                <div key={key as string}>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>{label}</label>
                  <select value={(form as any)[key as string]} onChange={e => setForm({ ...form, [key as string]: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {(opts as string[]).map(o => <option key={o} value={o}>{o}</option>)}
                  </select>
                </div>
              ))}
            </div>
            <div>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Description</label>
              <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
                rows={3} placeholder="Detailed description of the incident..."
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={submitting} onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" disabled={submitting} onClick={handleAdd}>
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'File Report'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Details Display Window */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Incident Details</DialogTitle></DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl" style={{ background: 'linear-gradient(135deg, #fef2f2, #fff7ed)' }}>
                <div className="flex items-center justify-between mb-2">
                  <span style={{ fontFamily: 'monospace', fontWeight: 700, color: '#1d4ed8', fontSize: '13px' }}>{selected.blotterNo}</span>
                  <PriorityBadge priority={selected.priority} />
                </div>
                <p style={{ fontWeight: 700, color: '#1e293b', fontSize: '16px' }}>{selected.title}</p>
                <StatusBadge status={selected.status} />
              </div>
              <div className="space-y-2">
                {[
                  ['Complainant', selected.complainant], 
                  ['Respondent', selected.respondent], 
                  ['Purok', selected.purok], 
                  ['Date Filed', selected.date], 
                  ['Description', selected.description]
                ].map(([k, v]) => (
                  <div key={k as string} className={`py-2 border-b border-slate-50 ${k === 'Description' ? 'flex flex-col gap-1' : 'flex justify-between'}`}>
                    <span style={{ fontSize: '12.5px', color: '#64748b', fontWeight: 600 }}>{k}</span>
                    <span style={{ fontSize: '13px', color: '#1e293b' }}>{v}</span>
                  </div>
                ))}
              </div>
              
              {/* Process Track Progression Timeline */}
              <div>
                <p style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b', marginBottom: '8px' }}>Timeline</p>
                <div className="space-y-2">
                  {[
                    { event: 'Incident reported', date: selected.date, color: '#1d4ed8' },
                    ...(selected.status !== 'Pending' ? [{ event: 'Investigation started', date: selected.date, color: '#7c3aed' }] : []),
                    ...(selected.status === 'Resolved' || selected.status === 'Closed' ? [{ event: 'Case resolved', date: selected.date, color: '#10b981' }] : []),
                  ].map((t, i) => (
                    <div key={i} className="flex items-center gap-3">
                      <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: t.color }} />
                      <span style={{ fontSize: '12.5px', color: '#1e293b' }}>{t.event}</span>
                      <span style={{ fontSize: '11px', color: '#94a3b8', marginLeft: 'auto' }}>{t.date}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => setShowDetail(false)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}