import React, { useState, useEffect } from 'react';
import { Plus, Search, Shield, Edit, Trash2, Eye, UserCheck } from 'lucide-react';
import { Button } from './ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from './ui/dialog';
import { Switch } from './ui/switch';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabaseClient';

export type Role = 'Administrator' | 'Barangay Captain' | 'Secretary' | 'Treasurer' | 'Kagawad' | 'Staff' | 'SK Officer';

export interface UserRecord {
  id: string | number;
  name: string;
  email: string;
  role: Role;
  status: boolean;
  lastLogin: string;
  joined: string;
}

interface UserManagementViewProps {
  currentUser?: {
    name: string;
    email: string;
    role: Role;
  };
}

const roleColors: Record<Role, string> = {
  'Administrator': 'bg-purple-100 text-purple-700 border border-purple-200',
  'Barangay Captain': 'bg-blue-100 text-blue-700 border border-blue-200',
  'Secretary': 'bg-indigo-100 text-indigo-700 border border-indigo-200',
  'Treasurer': 'bg-emerald-100 text-emerald-700 border border-emerald-200',
  'Kagawad': 'bg-amber-100 text-amber-700 border border-amber-200',
  'Staff': 'bg-slate-100 text-slate-600 border border-slate-200',
  'SK Officer': 'bg-pink-100 text-pink-700 border border-pink-200',
};

const emptyForm = { name: '', email: '', role: 'Staff' as Role, password: '' };
const roles: Role[] = ['Administrator', 'Barangay Captain', 'Secretary', 'Treasurer', 'Kagawad', 'Staff', 'SK Officer'];

export function UserManagementView({ 
  currentUser = { name: "Admin Account", email: "admin@barangay.gov.ph", role: "Administrator" }
}: UserManagementViewProps) {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('All');
  const [showAdd, setShowAdd] = useState(false);
  const [showEdit, setShowEdit] = useState(false);
  const [showView, setShowView] = useState(false);
  const [selected, setSelected] = useState<UserRecord | null>(null);
  const [form, setForm] = useState(emptyForm);

  const isAdmin = currentUser.role === 'Administrator';

  // Fetch profiles instantly when the component mounts
  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) {
      toast.error(error.message);
      return;
    }

    // Helper map to safely switch internal database keys over to custom interface structures
    const mappedUsers: UserRecord[] = (data || []).map((user: any) => {
      // Reconstruct UI display formatting safely from Postgres strings
      let formattedRole: Role = 'Staff';
      if (user.role) {
        if (user.role === 'admin') formattedRole = 'Administrator';
        else {
          formattedRole = (user.role.charAt(0).toUpperCase() + user.role.slice(1)) as Role;
        }
      }

      return {
        id: user.id,
        name: user.full_name || 'No Name Provided',
        email: user.username ? `${user.username}@barangay.local` : 'No Email Contact',
        role: formattedRole,
        status: user.status ?? true,
        lastLogin: user.updated_at ? new Date(user.updated_at).toLocaleDateString() : 'Never',
        joined: user.created_at
          ? new Date(user.created_at).toLocaleDateString('en-US', {
              month: 'short',
              year: 'numeric',
            })
          : 'N/A',
      };
    });

    setUsers(mappedUsers);
  };

  const filtered = users.filter((u) => {
    const q = search.toLowerCase();
    const match =
      !search ||
      u.name.toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q);

    return match && (roleFilter === 'All' || u.role === roleFilter);
  });

  // Dynamic statistics automatically track values fetched from Supabase cloud database arrays
  const stats = [
    { label: 'Total Users', value: users.length, color: '#1d4ed8' },
    { label: 'Active', value: users.filter((u) => u.status).length, color: '#059669' },
    { label: 'Inactive', value: users.filter((u) => !u.status).length, color: '#dc2626' },
    { label: 'Roles Active', value: new Set(users.map((u) => u.role)).size, color: '#7c3aed' },
  ];

  const toggleStatus = async (id: string | number) => {
    if (!isAdmin) {
      toast.error('Access Denied: Only Administrators can modify user status.');
      return;
    }

    const user = users.find((u) => u.id === id);
    if (!user) return;

    const { error } = await supabase
      .from('profiles')
      .update({
        status: !user.status,
      })
      .eq('id', id);

    if (error) {
      toast.error(error.message);
      return;
    }

    await fetchUsers();
    toast.success(`${user.name} was successfully ${user.status ? 'deactivated' : 'activated'}.`);
  };

  const handleAdd = async () => {
    if (!isAdmin) {
      toast.error('Access Denied: Only Administrators can create accounts.');
      return;
    }

    if (!form.name || !form.email) {
      toast.error('Please fill up name and email fields.');
      return;
    }

    // Convert customized frontend UI roles to standard lowercase db values ('admin', 'staff')
    const dbRole = form.role === 'Administrator' ? 'admin' : form.role.toLowerCase();

    const { error } = await supabase
      .from('profiles')
      .insert([
        {
          full_name: form.name,
          username: form.email.split('@')[0], // Extract prefix string securely to fit database username parameters
          role: dbRole as any,
          status: true,
        },
      ]);

    if (error) {
      toast.error(error.message);
      return;
    }

    await fetchUsers();
    setShowAdd(false);
    setForm(emptyForm);
    toast.success('User account created safely in database registry!');
  };

  const openEdit = (user: UserRecord) => {
    setSelected(user);
    setForm({
      name: user.name,
      email: user.email,
      role: user.role,
      password: '',
    });
    setShowEdit(true);
  };

  const handleEdit = async () => {
    if (!isAdmin) {
      toast.error('Access Denied: Only Administrators can update user configurations.');
      return;
    }

    if (!selected) return;
    const dbRole = form.role === 'Administrator' ? 'admin' : form.role.toLowerCase();

    const { error } = await supabase
      .from('profiles')
      .update({
        full_name: form.name,
        role: dbRole as any,
      })
      .eq('id', selected.id);

    if (error) {
      toast.error(error.message);
      return;
    }

    await fetchUsers();
    setShowEdit(false);
    setSelected(null);
    setForm(emptyForm);
    toast.success(`Account configurations applied globally!`);
  };

  const handleDelete = async (id: string | number) => {
    if (!isAdmin) {
      toast.error('Access Denied: Only Administrators can delete accounts.');
      return;
    }

    const user = users.find((u) => u.id === id);

    const { error } = await supabase
      .from('profiles')
      .delete()
      .eq('id', id);

    if (error) {
      toast.error(error.message);
      return;
    }

    await fetchUsers();
    toast.success(`${user?.name || 'User'} dropped permanently out of production registry.`);
  };

  return (
    <div className="space-y-5">
      {/* Top Header: Connected Authentication Session Monitoring Status */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 bg-white p-4 rounded-2xl border border-slate-100" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#0f172a' }}>User Management</h1>
          <p style={{ fontSize: '13.5px', color: '#64748b', marginTop: '2px' }}>Manage staff accounts and permissions</p>
        </div>
        
        <div className="flex items-center gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-2.5">
          <div className="w-8 h-8 rounded-lg bg-blue-600 flex items-center justify-center text-white">
            <UserCheck className="w-4 h-4" />
          </div>
          <div>
            <p style={{ fontSize: '11px', color: '#64748b', fontWeight: 500 }}>CURRENTLY LOGGED IN</p>
            <p style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>
              {currentUser.name} <span className="text-xs font-normal text-slate-500">({currentUser.role})</span>
            </p>
          </div>
        </div>
      </div>

      {/* Control Guard Warnings and Dynamic Creation Actions */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
        <div>
          {!isAdmin && (
            <p className="text-xs text-amber-600 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-lg font-medium">
              ⚠️ View-Only Mode: You are logged in as <strong>{currentUser.role}</strong>. Creating/Modifying accounts is disabled.
            </p>
          )}
        </div>
        <Button 
          onClick={() => isAdmin ? setShowAdd(true) : toast.error("Only Admin can create users.")} 
          disabled={!isAdmin}
          className={`gap-2 rounded-xl w-full sm:w-auto ${isAdmin ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'bg-slate-200 text-slate-400 cursor-not-allowed'}`}
        >
          <Plus className="w-4 h-4" /> Add User
        </Button>
      </div>

      {/* REACTIVE STATS SUMMARY CARDS */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {stats.map((s, i) => (
          <div key={i} className="bg-white rounded-2xl p-4 border border-slate-100 shadow-sm hover:shadow-md transition-all">
            <p style={{ fontSize: '26px', fontWeight: 700, color: s.color }}>{s.value}</p>
            <p style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Filter and Lookups Panel */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
        <div className="flex flex-col sm:flex-row gap-3">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
            <input value={search} onChange={e => setSearch(e.target.value)}
              placeholder="Search by name or email..."
              className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-xl bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
          </div>
          <select value={roleFilter} onChange={e => setRoleFilter(e.target.value)}
            className="px-3 py-2 border border-slate-200 rounded-xl bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
            <option value="All">Role: All</option>
            {roles.map(r => <option key={r}>{r}</option>)}
          </select>
        </div>
      </div>

      {/* Core Directory Layout Table Data Grid */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr style={{ background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                {['User', 'Role', 'Status', 'Last Login', 'Joined', 'Actions'].map(h => (
                  <th key={h} className="px-4 py-3 text-left" style={{ fontSize: '12px', fontWeight: 600, color: '#64748b', whiteSpace: 'nowrap' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filtered.length > 0 ? (
                filtered.map(u => (
                  <tr key={u.id} className="border-b border-slate-50 hover:bg-slate-50 transition-colors">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                          style={{ background: u.status ? '#eff6ff' : '#f1f5f9' }}>
                          <span style={{ fontSize: '12px', fontWeight: 700, color: u.status ? '#1d4ed8' : '#94a3b8' }}>
                            {(u.name || "").split(' ').map(n => n[0]).slice(0, 2).join('')}
                          </span>
                        </div>
                        <div>
                          <p style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b' }}>{u.name}</p>
                          <p style={{ fontSize: '11.5px', color: '#94a3b8' }}>{u.email}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      <span className={`flex items-center gap-1 px-2 py-0.5 rounded-full w-fit ${roleColors[u.role]}`} style={{ fontSize: '11.5px', fontWeight: 500 }}>
                        <Shield className="w-3 h-3" />
                        {u.role}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-2">
                        <Switch checked={u.status} disabled={!isAdmin} onCheckedChange={() => toggleStatus(u.id)} />
                        <span style={{ fontSize: '12px', color: u.status ? '#059669' : '#dc2626', fontWeight: 500 }}>
                          {u.status ? 'Active' : 'Inactive'}
                        </span>
                      </div>
                    </td>
                    <td className="px-4 py-3" style={{ fontSize: '12.5px', color: '#64748b' }}>{u.lastLogin}</td>
                    <td className="px-4 py-3" style={{ fontSize: '12.5px', color: '#64748b' }}>{u.joined}</td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1">
                        <button onClick={() => { setSelected(u); setShowView(true); }}
                          className="p-1.5 rounded-lg hover:bg-blue-50 text-slate-400 hover:text-blue-600 transition-colors">
                          <Eye className="w-4 h-4" />
                        </button>
                        
                        {isAdmin && (
                          <>
                            <button onClick={() => openEdit(u)}
                              className="p-1.5 rounded-lg hover:bg-amber-50 text-slate-400 hover:text-amber-600 transition-colors">
                              <Edit className="w-4 h-4" />
                            </button>
                            <button onClick={() => handleDelete(u.id)}
                              className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors">
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="text-center py-10 text-sm text-slate-400">No matching accounts found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Dialog Modal: Add User Account Container */}
      <Dialog open={showAdd} onOpenChange={setShowAdd}>
        <DialogContent className="max-w-md" aria-describedby={undefined}>
          <DialogHeader><DialogTitle>Add User Account</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            {[
              ['Full Name', 'name', 'text'], 
              ['Email Address', 'email', 'email'], 
              ['Password', 'password', 'password']
            ].map(([label, key, type]) => (
              <div key={key}>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>{label}</label>
                <input type={type} value={(form as any)[key]} onChange={e => setForm({ ...form, [key]: e.target.value })}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            ))}
            <div>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Role</label>
              <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value as Role })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                {roles.map(r => <option key={r}>{r}</option>)}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowAdd(false)}>Cancel</Button>
            <Button className="bg-blue-600 hover:bg-blue-700 text-white" onClick={handleAdd}>Create Account</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Modal: Edit details and Promote/Demote Role */}
      <Dialog open={showEdit} onOpenChange={setShowEdit}>
        <DialogContent className="max-w-md" aria-describedby={undefined}>
          <DialogHeader><DialogTitle>Edit Account / Modify Roles</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            <div>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Full Name</label>
              <input type="text" value={form.name} onChange={e => setForm({ ...form, name: e.target.value })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            </div>
            <div>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Email Address</label>
              <input type="email" value={form.email} disabled className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-100 text-sm text-slate-500 cursor-not-allowed outline-none" />
            </div>
            <div>
              <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>Manage Role (Promote/Demote)</label>
              <select value={form.role} onChange={e => setForm({ ...form, role: e.target.value as Role })}
                className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-purple-50/50 border-purple-200">
                {roles.map(r => <option key={r}>{r}</option>)}
              </select>
            </div>
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowEdit(false)}>Cancel</Button>
            <Button className="bg-purple-600 hover:bg-purple-700 text-white" onClick={handleEdit}>Update & Apply Role</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Dialog Modal: View Details Viewport */}
      <Dialog open={showView} onOpenChange={setShowView}>
        <DialogContent className="max-w-sm" aria-describedby={undefined}>
          <DialogHeader><DialogTitle>User Details</DialogTitle></DialogHeader>
          {selected && (
            <div className="space-y-3">
              <div className="flex items-center gap-3 p-4 bg-blue-50 rounded-xl">
                <div className="w-14 h-14 rounded-2xl bg-blue-200 flex items-center justify-center">
                  <span style={{ fontSize: '18px', fontWeight: 700, color: '#1d4ed8' }}>
                    {(selected.name || "").split(' ').map(n => n[0]).slice(0, 2).join('')}
                  </span>
                </div>
                <div>
                  <p style={{ fontWeight: 700, color: '#1e293b', fontSize: '15px' }}>{selected.name}</p>
                  <span className={`px-2 py-0.5 rounded-full ${roleColors[selected.role]}`} style={{ fontSize: '11.5px', fontWeight: 500 }}>{selected.role}</span>
                </div>
              </div>
              {[
                ['Email', selected.email], 
                ['Status', selected.status ? 'Active' : 'Inactive'], 
                ['Last Login', selected.lastLogin], 
                ['Member Since', selected.joined]
              ].map(([k, v]) => (
                <div key={k as string} className="flex justify-between py-1.5 border-b border-slate-50">
                  <span style={{ fontSize: '13px', color: '#64748b' }}>{k}</span>
                  <span style={{ fontSize: '13px', fontWeight: 500, color: k === 'Status' ? (selected.status ? '#059669' : '#dc2626') : '#1e293b' }}>{String(v)}</span>
                </div>
              ))}
            </div>
          )}
          <DialogFooter><Button variant="outline" onClick={() => setShowView(false)}>Close</Button></DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}