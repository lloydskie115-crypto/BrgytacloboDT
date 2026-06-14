import React, { useState, useEffect } from 'react';
import { Plus, Search, Download, Eye, CheckCircle, Clock, XCircle, Award, Printer, ChevronLeft, ChevronRight, Loader2, User } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabaseClient.ts';

const certTypes = [
  'Barangay Clearance', 'Residency Certificate', 'Indigency Certificate',
  'Community Tax Certificate (Cedula)', 'Business Permit Endorsement',
  'Good Moral Character', 'SK Certification', 'PWD Endorsement', 'Senior Citizen Processing'
];

type Cert = {
  id: number;
  controlNo: string;
  type: string;
  resident: string;
  purpose: string;
  issued: string;
  status: string;
  issuedBy: string;
  amount: string;
};

const StatusBadge = ({ status }: { status: string }) => {
  const styles: Record<string, string> = {
    Approved: 'bg-emerald-50 text-emerald-700 border border-emerald-200',
    Pending: 'bg-amber-50 text-amber-700 border border-amber-200',
    Processing: 'bg-blue-50 text-blue-700 border border-blue-200',
    Rejected: 'bg-red-50 text-red-700 border border-red-200',
  };
  const icons: Record<string, React.ElementType> = {
    Approved: CheckCircle, Pending: Clock, Processing: Clock, Rejected: XCircle
  };
  const Icon = icons[status] || Clock;
  return (
    <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full w-fit ${styles[status] || 'bg-slate-100 text-slate-600'}`}
      style={{ fontSize: '11.5px', fontWeight: 500 }}>
      <Icon className="w-3 h-3" />
      {status}
    </span>
  );
};

const emptyForm = { type: certTypes[0], resident: '', purpose: '', amount: '50.00' };

export function CertificatesView() {
  const [certs, setCerts] = useState<Cert[]>([]);
  const [residentsList, setResidentsList] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [typeFilter, setTypeFilter] = useState('All');
  const [page, setPage] = useState(1);
  const [showIssue, setShowIssue] = useState(false);
  const [showPreview, setShowPreview] = useState(false);
  const [selected, setSelected] = useState<Cert | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [showDropdown, setShowDropdown] = useState(false);
  const PER_PAGE = 8;

  useEffect(() => {
    fetchCertificates();
    fetchRegisteredResidents();
  }, []);

  const fetchCertificates = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('certificates')
        .select('*')
        .order('id', { ascending: false });

      if (error) throw error;

      const mappedData: Cert[] = (data || []).map((item: any) => ({
        id: item.id,
        controlNo: item.control_no,
        type: item.type,
        resident: item.resident,
        purpose: item.purpose,
        issued: new Date(item.created_at).toLocaleDateString('en-US', {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        }),
        status: item.status,
        issuedBy: item.issued_by || '—',
        amount: Number(item.amount).toFixed(2),
      }));

      setCerts(mappedData);
    } catch (error: any) {
      toast.error(error.message || 'Error pulling repository logs.');
    } finally {
      setLoading(false);
    }
  };

  const fetchRegisteredResidents = async () => {
    try {
      const { data, error } = await supabase
        .from('registered_residents')
        .select('resident_name');
      
      if (error) throw error;
      if (data) {
        setResidentsList(data.map((r: any) => r.resident_name));
      }
    } catch (error: any) {
      console.error('Error fetching resident directory:', error.message);
    }
  };

  const handleIssue = async () => {
    if (!form.resident || !form.purpose) {
      toast.error('Please fill out all required fields');
      return;
    }

    try {
      setSubmitting(true);
      const prefix = { 
        'Barangay Clearance': 'BC', 'Residency Certificate': 'RC', 'Indigency Certificate': 'IC', 
        'Community Tax Certificate (Cedula)': 'CT', 'Business Permit Endorsement': 'BP', 
        'Good Moral Character': 'GM', 'SK Certification': 'SK', 'PWD Endorsement': 'PW', 
        'Senior Citizen Processing': 'SC' 
      }[form.type] || 'XX';

      const controlNo = `${prefix}-2026-${String(certs.length + 1).padStart(3, '0')}`;

      const { error } = await supabase
        .from('certificates')
        .insert([{
          control_no: controlNo,
          type: form.type,
          resident: form.resident,
          purpose: form.purpose,
          amount: parseFloat(form.amount) || 0,
          status: 'Pending',
          issued_by: '—'
        }]);

      if (error) throw error;

      toast.success('Certificate request created');
      setShowIssue(false);
      setForm(emptyForm);
      fetchCertificates();
    } catch (error: any) {
      toast.error(error.message || 'Failed processing ledger transmission.');
    } finally {
      setSubmitting(false);
    }
  };

  const updateStatus = async (id: number, nextStatus: string) => {
    try {
      const { error } = await supabase
        .from('certificates')
        .update({ status: nextStatus, issued_by: 'Admin Staff' })
        .eq('id', id);

      if (error) throw error;

      toast.success(`Request status moved to ${nextStatus}`);
      setShowPreview(false);
      fetchCertificates();
    } catch (error: any) {
      toast.error(error.message || 'State modification failure.');
    }
  };

  const filtered = certs.filter(c => {
    const q = search.toLowerCase();
    const match = !search || c.resident.toLowerCase().includes(q) || c.controlNo.toLowerCase().includes(q) || c.type.toLowerCase().includes(q);
    return match && (statusFilter === 'All' || c.status === statusFilter) && (typeFilter === 'All' || c.type === typeFilter);
  });

  // Filter dropdown suggestions based on input value
  const dynamicSuggestions = residentsList.filter(name => 
    name.toLowerCase().includes(form.resident.toLowerCase()) &&
    name.toLowerCase() !== form.resident.toLowerCase()
  );

  const totalPages = Math.ceil(filtered.length / PER_PAGE) || 1;
  const paged = filtered.slice((page - 1) * PER_PAGE, page * PER_PAGE);
  const totalCount = certs.length;

  const stats = [
    { label: 'Approved', value: certs.filter(c => c.status === 'Approved').length, color: '#10b981' },
    { label: 'Pending', value: certs.filter(c => c.status === 'Pending').length, color: '#f59e0b' },
    { label: 'Processing', value: certs.filter(c => c.status === 'Processing').length, color: '#3b82f6' },
    { label: 'Rejected', value: certs.filter(c => c.status === 'Rejected').length, color: '#ef4444' },
  ];

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#0f172a' }}>Certificates & Clearances</h1>
          <p style={{ fontSize: '13.5px', color: '#64748b', marginTop: '2px' }}>Manage barangay certificate requests</p>
        </div>
        <Button onClick={() => setShowIssue(true)} className="bg-blue-600 hover:bg-blue-700 gap-2 rounded-xl">
          <Plus className="w-4 h-4" /> Issue Certificate
        </Button>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((s, i) => (
          <div key={i} className="bg-white rounded-2xl p-4 border border-slate-100" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
            <p style={{ fontSize: '28px', fontWeight: 700, color: s.color }}>{s.value}</p>
            <p style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>{s.label}</p>
            <div className="mt-2 h-1.5 rounded-full bg-slate-100 overflow-hidden">
              <div className="h-full rounded-full transition-all" style={{ width: `${totalCount > 0 ? (s.value / totalCount) * 100 : 0}%`, background: s.color }} />
            </div>
          </div>
        ))}
      </div>

      {/* Services grid */}
      <div className="bg-white rounded-2xl border border-slate-100 p-5" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
        <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a', marginBottom: '12px' }}>Available Services</h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {certTypes.map((type, i) => (
            <button key={i}
              onClick={() => { setForm({ ...emptyForm, type }); setShowIssue(true); }}
              className="p-3 rounded-xl border border-slate-200 hover:border-blue-400 hover:bg-blue-50 transition-all text-left group">
              <div className="w-8 h-8 rounded-lg bg-blue-100 flex items-center justify-center mb-2 group-hover:bg-blue-200 transition-colors">
                <Award className="w-4 h-4 text-blue-600" />
              </div>
              <p style={{ fontSize: '12px', fontWeight: 600, color: '#1e293b', lineHeight: 1.3 }}>{type}</p>
            </button>
          ))}
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input value={search} onChange={e => { setSearch(e.target.value); setPage(1); }}
              placeholder="Search by control number, resident, type..."
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <select value={statusFilter} onChange={e => { setStatusFilter(e.target.value); setPage(1); }}
            className="px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            {['All', 'Approved', 'Pending', 'Processing', 'Rejected'].map(s => <option key={s}>{s === 'All' ? 'Status: All' : s}</option>)}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                {['Control No.', 'Certificate Type', 'Resident', 'Purpose', 'Date Issued', 'Issued By', 'Status', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left" style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-sm text-slate-400">
                    <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-slate-300" />
                    Syncing certificate records...
                  </td>
                </tr>
              ) : paged.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-10 text-sm text-slate-400">
                    No certificate records found.
                  </td>
                </tr>
              ) : (
                paged.map(c => (
                  <tr key={c.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <span style={{ fontSize: '12.5px', fontWeight: 700, color: '#1d4ed8', fontFamily: 'monospace' }}>{c.controlNo}</span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Award className="w-4 h-4 text-purple-500 flex-shrink-0" />
                        <span style={{ fontSize: '13px', color: '#1e293b' }}>{c.type}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3" style={{ fontSize: '13px', fontWeight: 500, color: '#374151' }}>{c.resident}</td>
                    <td className="px-4 py-3" style={{ fontSize: '13px', color: '#374151' }}>{c.purpose}</td>
                    <td className="px-4 py-3" style={{ fontSize: '13px', color: '#374151' }}>{c.issued}</td>
                    <td className="px-4 py-3" style={{ fontSize: '13px', color: '#374151' }}>{c.issuedBy}</td>
                    <td className="px-4 py-3"><StatusBadge status={c.status} /></td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => { setSelected(c); setShowPreview(true); }}
                          className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-colors">
                          <Eye className="w-4 h-4" />
                        </button>
                        <button className="p-1.5 rounded-lg hover:bg-emerald-50 text-slate-400 hover:text-emerald-600 transition-colors">
                          <Printer className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        
        {/* Pagination links */}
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

      {/* Issue Modal */}
      <Dialog open={showIssue} onOpenChange={(val) => { setShowIssue(val); if(!val) setShowDropdown(false); }}>
        <DialogContent className="max-w-md overflow-visible">
          <DialogHeader><DialogTitle>Issue New Certificate Request</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2 relative">
            <div>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Certificate Type</label>
              <select value={form.type} onChange={e => setForm({ ...form, type: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                {certTypes.map(t => <option key={t} value={t}>{t}</option>)}
              </select>
            </div>
            
            {/* Auto-filtering Resident Dropdown Container */}
            <div className="relative">
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Resident Name</label>
              <div className="relative">
                <input 
                  value={form.resident} 
                  onChange={e => {
                    setForm({ ...form, resident: e.target.value });
                    setShowDropdown(true);
                  }}
                  onFocus={() => setShowDropdown(true)}
                  placeholder="Type to search system records..."
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" 
                />
                <User className="absolute right-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointers-events-none" />
              </div>

              {/* Suggestions Panel */}
              {showDropdown && dynamicSuggestions.length > 0 && (
                <div className="absolute z-50 left-0 right-0 mt-1 max-h-48 overflow-y-auto bg-white border border-slate-200 rounded-lg shadow-lg">
                  {dynamicSuggestions.map((name, idx) => (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        setForm({ ...form, resident: name });
                        setShowDropdown(false);
                      }}
                      className="w-full px-4 py-2 text-left text-sm text-slate-700 hover:bg-blue-50 hover:text-blue-600 transition-colors border-b border-slate-50 last:border-none"
                    >
                      {name}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Purpose</label>
              <input value={form.purpose} onChange={e => setForm({ ...form, purpose: e.target.value })}
                placeholder="e.g., Employment, School Enrollment"
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Fee (₱)</label>
              <input value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" disabled={submitting} onClick={() => setShowIssue(false)}>Cancel</Button>
            <Button className="bg-blue-600 hover:bg-blue-700" disabled={submitting} onClick={handleIssue}>
              {submitting ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create Request'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Preview Modal */}
      <Dialog open={showPreview} onOpenChange={setShowPreview}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Certificate Details</DialogTitle></DialogHeader>
          {selected && (
            <div className="space-y-3">
              <div className="p-4 bg-gradient-to-br from-blue-50 to-purple-50 rounded-xl border border-blue-100 text-center">
                <Award className="w-10 h-10 text-blue-600 mx-auto mb-2" />
                <p style={{ fontWeight: 700, color: '#1e293b', fontSize: '15px' }}>{selected.type}</p>
                <p style={{ fontSize: '12px', color: '#64748b', fontFamily: 'monospace' }}>{selected.controlNo}</p>
              </div>
              {[
                ['Resident', selected.resident], 
                ['Purpose', selected.purpose], 
                ['Assessment Fee', `₱${selected.amount}`],
                ['Date Created', selected.issued], 
                ['Issued By', selected.issuedBy]
              ].map(([k, v]) => (
                <div key={k as string} className="flex justify-between py-1.5 border-b border-slate-50">
                  <span style={{ fontSize: '13px', color: '#64748b' }}>{k}</span>
                  <span style={{ fontSize: '13px', fontWeight: 500, color: '#1e293b' }}>{v}</span>
                </div>
              ))}
              <div className="flex items-center justify-between py-1.5">
                <span style={{ fontSize: '13px', color: '#64748b' }}>Status</span>
                <StatusBadge status={selected.status} />
              </div>

              {selected.status === 'Pending' && (
                <div className="grid grid-cols-2 gap-2 pt-2">
                  <Button size="sm" variant="outline" className="border-red-200 text-red-600 hover:bg-red-50" onClick={() => updateStatus(selected.id, 'Rejected')}>Reject</Button>
                  <Button size="sm" className="bg-emerald-600 hover:bg-emerald-700" onClick={() => updateStatus(selected.id, 'Approved')}>Approve</Button>
                </div>
              )}
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowPreview(false)}>Close</Button>
            <Button className="bg-blue-600 hover:bg-blue-700 gap-2"><Printer className="w-4 h-4" /> Print</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}