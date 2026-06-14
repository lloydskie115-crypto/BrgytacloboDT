import React, { useState, useEffect } from 'react';
import { Bell, Check, CheckCheck, Trash2, Users, Award, AlertTriangle, FileText, FolderOpen, HardDrive, HelpCircle, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabaseClient.ts';

export type NotifType = 'info' | 'success' | 'warning' | 'error';

export interface NotificationItem {
  id: string | number;
  type: NotifType;
  title: string;
  message: string;
  time: string;
  read: boolean;
  category: string;
  isToday?: boolean;
}

const typeColors: Record<NotifType, { icon: string; bg: string; dot: string }> = {
  info: { icon: '#3b82f6', bg: '#eff6ff', dot: '#3b82f6' },
  success: { icon: '#10b981', bg: '#ecfdf5', dot: '#10b981' },
  warning: { icon: '#f59e0b', bg: '#fffbeb', dot: '#f59e0b' },
  error: { icon: '#ef4444', bg: '#fef2f2', dot: '#ef4444' },
};

const categoryIcons: Record<string, React.ComponentType<any>> = {
  Residents: Users,
  Households: Users,
  Certificates: Award,
  Incidents: AlertTriangle,
  Projects: FolderOpen,
  Documents: FileText,
  System: HardDrive,
};

const categories = ['All', 'Residents', 'Households', 'Certificates', 'Incidents', 'Projects', 'Documents', 'System'];

export function NotificationsView() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('All');
  const [readFilter, setReadFilter] = useState<'all' | 'unread' | 'read'>('all');

  useEffect(() => {
    fetchNotifications();

    // Establish dynamic Realtime listener matrix channel pipeline
    const notificationsChannel = supabase
      .channel('live-notifications-feed')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'notifications' },
        () => {
          fetchNotifications(); // Silent update feed arrays on remote sync mutation instances
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(notificationsChannel);
    };
  }, []);

  const fetchNotifications = async () => {
    try {
      const { data, error } = await supabase
        .from('notifications')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      const todayStart = new Date();
      todayStart.setHours(0, 0, 0, 0);

      const parsed: NotificationItem[] = (data || []).map(item => {
        const itemDate = new Date(item.created_at);
        return {
          id: item.id,
          type: item.type as NotifType,
          title: item.title,
          message: item.message,
          category: item.category,
          read: item.read,
          isToday: itemDate >= todayStart,
          time: itemDate.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) + ' • ' + 
                itemDate.toLocaleDateString([], { month: 'short', day: 'numeric' })
        };
      });

      setNotifications(parsed);
    } catch (err: any) {
      console.error('Error matching dynamic feeds:', err.message);
    } finally {
      setLoading(false);
    }
  };

  const filtered = notifications.filter(n => {
    return (filter === 'All' || n.category === filter) &&
      (readFilter === 'all' || (readFilter === 'unread' ? !n.read : n.read));
  });

  const unreadCount = notifications.filter(n => !n.read).length;
  const readCount = notifications.filter(n => n.read).length;
  const todayCount = notifications.filter(n => n.isToday).length;

  const markRead = async (id: string | number) => {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('id', id);

      if (error) throw error;
      setNotifications(prev => prev.map(n => n.id === id ? { ...n, read: true } : n));
    } catch (err: any) {
      toast.error('Failed to update status descriptor ledger.');
    }
  };

  const markAllRead = async () => {
    try {
      const { error } = await supabase
        .from('notifications')
        .update({ read: true })
        .eq('read', false);

      if (error) throw error;
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
      toast.success('All alerts catalogued as read');
    } catch (err: any) {
      toast.error('Operational adjustment failure.');
    }
  };

  const deleteNotif = async (id: string | number) => {
    try {
      const { error } = await supabase
        .from('notifications')
        .delete()
        .eq('id', id);

      if (error) throw error;
      setNotifications(prev => prev.filter(n => n.id !== id));
      toast.success('Notification removed from registry');
    } catch (err: any) {
      toast.error('Error purging row sequence reference.');
    }
  };

  const clearAll = async () => {
    try {
      if (notifications.length === 0) return;
      
      const { error } = await supabase
        .from('notifications')
        .delete()
        .neq('id', 0); // Safe truncate operation baseline hook targeting whole range

      if (error) throw error;
      setNotifications([]);
      toast.success('All notification entries cleared');
    } catch (err: any) {
      toast.error('Truncation request denied.');
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#0f172a' }}>Notifications</h1>
          <p style={{ fontSize: '13.5px', color: '#64748b', marginTop: '2px' }}>
            {loading ? 'Refreshing alerts...' : unreadCount > 0 ? `${unreadCount} unread notifications` : 'All caught up!'}
          </p>
        </div>
        <div className="flex gap-2">
          {unreadCount > 0 && (
            <Button variant="outline" onClick={markAllRead} className="gap-2 rounded-xl" style={{ fontSize: '13px' }}>
              <CheckCheck className="w-4 h-4" /> Mark all read
            </Button>
          )}
          <Button variant="outline" onClick={clearAll} className="gap-2 rounded-xl text-red-600 border-red-200 hover:bg-red-50" style={{ fontSize: '13px' }}>
            <Trash2 className="w-4 h-4" /> Clear all
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
        {[
          { label: 'Total Logs', value: notifications.length, color: '#1d4ed8' },
          { label: 'Unread Alerts', value: unreadCount, color: '#dc2626' },
          { label: 'Archived Read', value: readCount, color: '#059669' },
          { label: 'Received Today', value: todayCount, color: '#7c3aed' },
        ].map((s, i) => (
          <div key={i} className="bg-white rounded-2xl p-4 border border-slate-100" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
            <p style={{ fontSize: '26px', fontWeight: 700, color: s.color }}>{loading ? '...' : s.value}</p>
            <p style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px' }}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Control Filter Bar Layout */}
      <div className="bg-white rounded-2xl border border-slate-100 p-4" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
        <div className="flex flex-wrap gap-3 items-center">
          <div className="flex gap-1">
            {(['all', 'unread', 'read'] as const).map(f => (
              <button key={f} onClick={() => setReadFilter(f)}
                className={`px-3 py-1.5 rounded-lg transition-colors capitalize ${readFilter === f ? 'bg-blue-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                style={{ fontSize: '12.5px', fontWeight: 500 }}>
                {f}
              </button>
            ))}
          </div>
          <div className="flex gap-1.5 flex-wrap">
            {categories.map(cat => (
              <button key={cat} onClick={() => setFilter(cat)}
                className={`px-3 py-1.5 rounded-lg transition-colors ${filter === cat ? 'bg-slate-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}`}
                style={{ fontSize: '12px' }}>
                {cat}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Core Notification Processing Stream Feed */}
      <div className="bg-white rounded-2xl border border-slate-100 overflow-hidden" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
        {loading ? (
          <div className="py-16 text-center text-slate-400 text-sm flex flex-col items-center justify-center gap-2">
            <Loader2 className="w-6 h-6 animate-spin text-blue-500" />
            Synchronizing live alerts registry interface...
          </div>
        ) : filtered.length === 0 ? (
          <div className="py-16 text-center">
            <Bell className="w-12 h-12 text-slate-200 mx-auto mb-3" />
            <p style={{ fontSize: '14px', color: '#94a3b8' }}>No notifications found matching active criteria parameters.</p>
          </div>
        ) : (
          <div className="divide-y divide-slate-50">
            {filtered.map(n => {
              const Icon = categoryIcons[n.category] || HelpCircle;
              const tc = typeColors[n.type] || typeColors.info;
              return (
                <div key={n.id}
                  className={`flex items-start gap-4 px-5 py-4 hover:bg-slate-50 transition-colors ${!n.read ? 'bg-blue-50/30' : ''}`}>
                  <div className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 mt-0.5"
                    style={{ background: tc.bg }}>
                    <Icon className="w-5 h-5" style={{ color: tc.icon }} />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <p style={{ fontSize: '13.5px', fontWeight: n.read ? 500 : 700, color: '#1e293b' }}>{n.title}</p>
                          {!n.read && <div className="w-2 h-2 rounded-full flex-shrink-0" style={{ background: tc.dot }} />}
                        </div>
                        <p style={{ fontSize: '12.5px', color: '#64748b', marginTop: '2px', lineHeight: 1.5 }}>{n.message}</p>
                        <div className="flex items-center gap-3 mt-1.5">
                          <span className="px-2 py-0.5 bg-slate-100 text-slate-500 rounded-lg" style={{ fontSize: '11px' }}>{n.category}</span>
                          <span style={{ fontSize: '11.5px', color: '#94a3b8' }}>{n.time}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {!n.read && (
                      <button onClick={() => markRead(n.id)}
                        className="p-1.5 rounded-lg hover:bg-blue-100 text-blue-500 transition-colors" title="Mark as read">
                        <Check className="w-4 h-4" />
                      </button>
                    )}
                    <button onClick={() => deleteNotif(n.id)}
                      className="p-1.5 rounded-lg hover:bg-red-50 text-slate-400 hover:text-red-500 transition-colors" title="Delete">
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}