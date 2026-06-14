import React, { useState, useEffect } from 'react';
import { Plus, Search, Eye, Edit, Calendar, DollarSign, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabaseClient.ts';

type ProjStatus = 'Planned' | 'Ongoing' | 'Completed' | 'Suspended';

const statusColors: Record<ProjStatus, { badge: string; bar: string }> = {
  Planned: { badge: 'bg-slate-100 text-slate-600 border border-slate-200', bar: '#94a3b8' },
  Ongoing: { badge: 'bg-blue-50 text-blue-700 border border-blue-200', bar: '#3b82f6' },
  Completed: { badge: 'bg-emerald-50 text-emerald-700 border border-emerald-200', bar: '#10b981' },
  Suspended: { badge: 'bg-red-50 text-red-700 border border-red-200', bar: '#ef4444' },
};

type Project = {
  id: number;
  name: string;
  category: string;
  budget: number;
  spent: number;
  start: string;
  end: string;
  status: ProjStatus;
  progress: number;
  description: string;
};

const emptyForm = { 
  name: '', 
  category: 'Infrastructure', 
  budget: '', 
  spent: '', 
  progress: '', 
  start: '', 
  end: '', 
  description: '', 
  status: 'Planned' as ProjStatus 
};

const categories = ['All', 'Infrastructure', 'Social Services', 'Utilities', 'Education', 'Health', 'Environment'];

export function ProjectsView() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [categoryFilter, setCategoryFilter] = useState('All');
  
  // Modal controllers
  const [showFormModal, setShowFormModal] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  
  const [showDetail, setShowDetail] = useState(false);
  const [selected, setSelected] = useState<Project | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  useEffect(() => {
    fetchProjects();
  }, []);

  const fetchProjects = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('projects')
        .select('*')
        .order('id', { ascending: false });

      if (error) throw error;

      const mappedData: Project[] = (data || []).map((item: any) => ({
        id: item.id,
        name: item.name,
        category: item.category,
        budget: Number(item.budget) || 0,
        spent: Number(item.spent) || 0,
        start: item.start_date || '',
        end: item.end_date || '',
        status: item.status as ProjStatus,
        progress: Number(item.progress) || 0,
        description: item.description || ''
      }));

      setProjects(mappedData);
    } catch (error: any) {
      toast.error(error.message || 'Error executing projects index retrieval sync.');
    } finally {
      setLoading(false);
    }
  };

  const openAddModal = () => {
    setIsEditMode(false);
    setEditingId(null);
    setForm(emptyForm);
    setShowFormModal(true);
  };

  const openEditModal = (p: Project, e: React.MouseEvent) => {
    e.stopPropagation(); // Avoid triggering open card detail row wrappers
    setIsEditMode(true);
    setEditingId(p.id);
    setForm({
      name: p.name,
      category: p.category,
      budget: p.budget.toString(),
      spent: p.spent.toString(),
      progress: p.progress.toString(),
      start: p.start,
      end: p.end,
      description: p.description,
      status: p.status
    });
    setShowFormModal(true);
  };

  const handleSaveProject = async () => {
    if (!form.name || !form.budget) {
      toast.error('Project Name and Budget parameters are mandatory.');
      return;
    }

    try {
      setSubmitting(true);
      
      const payload = {
        name: form.name,
        category: form.category,
        budget: Number(form.budget) || 0,
        spent: isEditMode ? Number(form.spent) || 0 : 0,
        start_date: form.start,
        end_date: form.end,
        status: form.status,
        progress: isEditMode ? Math.min(Math.max(Number(form.progress) || 0, 0), 100) : 0,
        description: form.description
      };

      if (isEditMode && editingId) {
        // Update Pipeline
        const { error } = await supabase
          .from('projects')
          .update(payload)
          .eq('id', editingId);

        if (error) throw error;
        toast.success('Project details updated successfully');
      } else {
        // Insertion Pipeline
        const { error } = await supabase
          .from('projects')
          .insert([payload]);

        if (error) throw error;
        toast.success('Project logged into infrastructure stack matrix');
      }

      setShowFormModal(false);
      setForm(emptyForm);
      fetchProjects();
    } catch (error: any) {
      toast.error(error.message || 'Could not commit structural transaction logic mutations.');
    } finally {
      setSubmitting(false);
    }
  };

  const filtered = projects.filter(p => {
    const q = search.toLowerCase();
    const match = !search || p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q);
    return match && (statusFilter === 'All' || p.status === statusFilter) && (categoryFilter === 'All' || p.category === categoryFilter);
  });

  const totalBudget = projects.reduce((a, p) => a + p.budget, 0);
  const totalSpent = projects.reduce((a, p) => a + p.spent, 0);
  const totalBudgetM = totalBudget / 1000000;
  const totalSpentM = totalSpent / 1000000;
  const utilizationRate = totalBudget > 0 ? (totalSpent / totalBudget) * 100 : 0;

  const summaryCards = [
    { label: 'Total Projects', value: loading ? '...' : projects.length, color: '#1d4ed8' },
    { label: 'Ongoing', value: loading ? '...' : projects.filter(p => p.status === 'Ongoing').length, color: '#7c3aed' },
    { label: 'Completed', value: loading ? '...' : projects.filter(p => p.status === 'Completed').length, color: '#059669' },
    { label: 'Total Budget', value: loading ? '...' : `₱${totalBudgetM.toFixed(2)}M`, color: '#d97706' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#0f172a' }}>Projects</h1>
          <p style={{ fontSize: '13.5px', color: '#64748b', marginTop: '2px' }}>
            {loading ? 'Fetching records...' : `${filtered.length} projects`}
          </p>
        </div>
        <div className="flex gap-2">
          {(['cards', 'table'] as const).map(m => (
            <button key={m} onClick={() => setViewMode(m)}
              className={`px-3 py-1.5 rounded-xl border text-sm transition-colors ${viewMode === m ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-slate-500 border-slate-200 hover:bg-slate-50'}`}>
              {m === 'cards' ? 'Cards' : 'Table'}
            </button>
          ))}
          <Button onClick={openAddModal} className="bg-blue-600 hover:bg-blue-700 gap-2 rounded-xl">
            <Plus className="w-4 h-4" /> Add Project
          </Button>
        </div>
      </div>

      {/* Summary */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {summaryCards.map((c, i) => (
          <div key={i} className="bg-white rounded-2xl p-4 border border-slate-100 hover:shadow-md transition-all"
            style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
            <p style={{ fontSize: '24px', fontWeight: 700, color: c.color }}>{c.value}</p>
            <p style={{ fontSize: '12.5px', color: '#64748b', marginTop: '4px' }}>{c.label}</p>
          </div>
        ))}
      </div>

      {/* Budget overview */}
      <div className="bg-white rounded-2xl p-5 border border-slate-100" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
        <div className="flex items-center justify-between mb-3">
          <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>Budget Overview</h3>
          <span style={{ fontSize: '13px', color: '#64748b' }}>
            {loading ? 'Calculating allocations...' : `₱${totalSpentM.toFixed(2)}M of ₱${totalBudgetM.toFixed(2)}M utilized`}
          </span>
        </div>
        <div className="h-3 rounded-full bg-slate-100 overflow-hidden">
          <div className="h-full rounded-full bg-gradient-to-r from-blue-500 to-blue-700 transition-all"
            style={{ width: `${Math.min(utilizationRate, 100)}%` }} />
        </div>
        <div className="flex justify-between mt-1.5">
          <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>Budget Utilized: {utilizationRate.toFixed(1)}%</span>
          <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>Remaining: ₱{((totalBudget - totalSpent) / 1000000).toFixed(2)}M</span>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search projects..."
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <div className="flex gap-2">
            {[
              ['Status', statusFilter, setStatusFilter, ['All', 'Planned', 'Ongoing', 'Completed', 'Suspended']],
              ['Category', categoryFilter, setCategoryFilter, categories]
            ].map(([label, val, setter, opts]) => (
              <select key={label as string} value={val as string} onChange={e => (setter as any)(e.target.value)}
                className="px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                {(opts as string[]).map(o => <option key={o} value={o}>{o === 'All' ? `${label}: All` : o}</option>)}
              </select>
            ))}
          </div>
        </div>
      </div>

      {/* Grid displays */}
      {loading ? (
        <div className="bg-white rounded-2xl p-16 text-center border border-slate-100 text-slate-400 text-sm">
          <Loader2 className="w-6 h-6 animate-spin mx-auto text-blue-500 mb-2" />
          Synchronizing dynamic backend infrastructure components...
        </div>
      ) : filtered.length === 0 ? (
        <div className="bg-white rounded-2xl p-10 text-center border border-slate-100 text-slate-400 text-sm">
          No projects record discovered matching parameters.
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filtered.map(p => {
            const sc = statusColors[p.status];
            return (
              <div key={p.id} className="bg-white rounded-2xl p-5 border border-slate-100 hover:shadow-md transition-all cursor-pointer relative group"
                style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}
                onClick={() => { setSelected(p); setShowDetail(true); }}>
                
                <div className="absolute top-4 right-4 flex gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                  <button onClick={(e) => openEditModal(p, e)}
                    className="p-1.5 bg-slate-50 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-colors border border-slate-100">
                    <Edit className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="flex items-start justify-between mb-3">
                  <div className="flex-1 pr-6">
                    <div className="flex items-center gap-2 mb-1">
                      <span className="px-2 py-0.5 bg-blue-50 text-blue-600 rounded-lg" style={{ fontSize: '11px', fontWeight: 600 }}>{p.category}</span>
                      <span className={`px-2 py-0.5 rounded-full ${sc.badge}`} style={{ fontSize: '11.5px', fontWeight: 500 }}>{p.status}</span>
                    </div>
                    <h4 style={{ fontSize: '14px', fontWeight: 700, color: '#0f172a', lineHeight: 1.3 }}>{p.name}</h4>
                  </div>
                </div>
                <p style={{ fontSize: '12.5px', color: '#64748b', marginBottom: '12px' }} className="line-clamp-2">{p.description}</p>
                <div className="mb-3">
                  <div className="flex justify-between mb-1">
                    <span style={{ fontSize: '12px', color: '#64748b' }}>Budget Progress</span>
                    <span style={{ fontSize: '12px', fontWeight: 600, color: '#1e293b' }}>{p.progress}%</span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full transition-all" style={{ width: `${p.progress}%`, background: sc.bar }} />
                  </div>
                </div>
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <DollarSign className="w-3.5 h-3.5 text-slate-400" />
                    <span style={{ fontSize: '12.5px', color: '#374151' }}>₱{(p.budget / 1000000).toFixed(2)}M</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Calendar className="w-3.5 h-3.5 text-slate-400" />
                    <span style={{ fontSize: '12px', color: '#64748b' }}>{p.start || 'N/A'} – {p.end || 'N/A'}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                  {['Project Name', 'Category', 'Budget', 'Progress', 'Timeline', 'Status', 'Actions'].map(h => (
                    <th key={h} className="px-4 py-3 text-left" style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map(p => {
                  const sc = statusColors[p.status];
                  return (
                    <tr key={p.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                      <td className="px-4 py-3">
                        <div>
                          <p style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{p.name}</p>
                          <span className="px-1.5 py-0.5 bg-blue-50 text-blue-600 rounded" style={{ fontSize: '11px' }}>{p.category}</span>
                        </div>
                      </td>
                      <td className="px-4 py-3" style={{ fontSize: '13px', color: '#374151' }}>₱{(p.budget / 1000000).toFixed(2)}M</td>
                      <td className="px-4 py-3 min-w-[120px]">
                        <div className="flex items-center gap-2">
                          <div className="flex-1 h-2 rounded-full bg-slate-100 overflow-hidden">
                            <div className="h-full rounded-full" style={{ width: `${p.progress}%`, background: sc.bar }} />
                          </div>
                          <span style={{ fontSize: '12px', fontWeight: 600, color: '#374151', whiteSpace: 'nowrap' }}>{p.progress}%</span>
                        </div>
                      </td>
                      <td className="px-4 py-3" style={{ fontSize: '12.5px', color: '#64748b', whiteSpace: 'nowrap' }}>{p.start || 'N/A'} – {p.end || 'N/A'}</td>
                      <td className="px-4 py-3">
                        <span className={`px-2 py-0.5 rounded-full ${sc.badge}`} style={{ fontSize: '11.5px', fontWeight: 500 }}>{p.status}</span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          <button onClick={() => { setSelected(p); setShowDetail(true); }}
                            className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-colors">
                            <Eye className="w-4 h-4" />
                          </button>
                          <button onClick={(e) => openEditModal(p, e)}
                            className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-400 hover:text-amber-600 transition-colors">
                            <Edit className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Form Dialog (Handles BOTH Add & Edit workflows seamlessly) */}
      <Dialog open={showFormModal} onOpenChange={setShowFormModal}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{isEditMode ? 'Modify Project Parameters' : 'Add New Project'}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2 max-h-[65vh] overflow-y-auto pr-1">
            <div>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Project Name</label>
              <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Budget (₱)</label>
                <input type="number" value={form.budget} onChange={e => setForm({ ...form, budget: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              {isEditMode ? (
                <div>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Spent (₱)</label>
                  <input type="number" value={form.spent} onChange={e => setForm({ ...form, spent: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              ) : (
                <div className="bg-slate-50 rounded-lg border border-dashed border-slate-200 flex items-center justify-center text-center p-2 text-[11.5px] text-slate-400 italic">
                  Utilization metrics launch flat at ₱0.00
                </div>
              )}
            </div>

            {isEditMode && (
              <div>
                <div className="flex justify-between items-center mb-1">
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151' }}>Completion Progress Percentage</label>
                  <span className="text-xs font-bold text-blue-600">{form.progress || 0}%</span>
                </div>
                <input type="range" min="0" max="100" value={form.progress} onChange={e => setForm({ ...form, progress: e.target.value })}
                  className="w-full accent-blue-600 cursor-pointer h-2 bg-slate-100 rounded-lg appearance-none" />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Start Date</label>
                <input type="month" value={form.start} onChange={e => setForm({ ...form, start: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
              <div>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>End Date</label>
                <input type="month" value={form.end} onChange={e => setForm({ ...form, end: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            </div>

            {[
              ['Category', 'category', categories.slice(1)], 
              ['Status', 'status', ['Planned', 'Ongoing', 'Completed', 'Suspended']]
            ].map(([label, key, opts]) => (
              <div key={key as string}>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>{label}</label>
                <select value={(form as any)[key as string]} onChange={e => setForm({ ...form, [key as string]: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                  {(opts as string[]).map(o => <option key={o} value={o}>{o}</option>)}
                </select>
              </div>
            ))}

            <div>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Description</label>
              <textarea value={form.description} onChange={e => setForm({ ...form, description: e.target.value })}
                rows={3} className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={submitting} onClick={() => setShowFormModal(false)}>Cancel</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" disabled={submitting} onClick={handleSaveProject}>
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : isEditMode ? 'Update Database' : 'Save Project'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Detail Modal */}
      <Dialog open={showDetail} onOpenChange={setShowDetail}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Project Details</DialogTitle></DialogHeader>
          {selected && (
            <div className="space-y-4">
              <div className="p-4 bg-blue-50 rounded-xl">
                <div className="flex items-center gap-2 mb-1">
                  <span className="px-2 py-0.5 bg-blue-200 text-blue-700 rounded-lg" style={{ fontSize: '11px', fontWeight: 600 }}>{selected.category}</span>
                  <span className={`px-2 py-0.5 rounded-full ${statusColors[selected.status].badge}`} style={{ fontSize: '11.5px' }}>{selected.status}</span>
                </div>
                <h3 style={{ fontWeight: 700, color: '#0f172a', fontSize: '15px' }}>{selected.name}</h3>
              </div>
              <p style={{ fontSize: '13.5px', color: '#374151' }}>{selected.description}</p>
              <div>
                <div className="flex justify-between mb-1">
                  <span style={{ fontSize: '13px', color: '#64748b' }}>Budget Progress ({selected.progress}%)</span>
                  <span style={{ fontSize: '13px', fontWeight: 600 }}>₱{(selected.spent / 1000000).toFixed(2)}M / ₱{(selected.budget / 1000000).toFixed(2)}M</span>
                </div>
                <div className="w-full h-3 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full transition-all" style={{ width: `${selected.progress}%`, background: statusColors[selected.status].bar }} />
                </div>
              </div>
              {[
                ['Timeline', `${selected.start || 'N/A'} – ${selected.end || 'N/A'}`], 
                ['Budget Remaining', `₱${((selected.budget - selected.spent) / 1000000).toFixed(2)}M`]
              ].map(([k, v]) => (
                <div key={k as string} className="flex justify-between py-1.5 border-b border-slate-50">
                  <span style={{ fontSize: '13px', color: '#64748b' }}>{k}</span>
                  <span style={{ fontSize: '13px', fontWeight: 500, color: '#1e293b' }}>{v}</span>
                </div>
              ))}
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => setShowDetail(false)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}