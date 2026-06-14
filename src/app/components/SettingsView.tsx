import React, { useState, useEffect } from 'react';
import { Save, Bell, Lock, Globe, Database, Building, Phone, Loader2 } from 'lucide-react';
import { Button } from './ui/button';
import { Switch } from './ui/switch';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabaseClient.ts';

const tabs = ['Barangay Info', 'Notifications', 'Security', 'System'];

export interface BarangayInfo {
  name: string;
  municipality: string;
  province: string;
  region: string;
  captain: string;
  secretary: string;
  treasurer: string;
  phone: string;
  email: string;
  address: string;
  zipCode: string;
}

export interface NotificationSettings {
  emailAlerts: boolean;
  smsAlerts: boolean;
  newResident: boolean;
  certRequest: boolean;
  incidentReport: boolean;
  backupComplete: boolean;
  weeklyReport: boolean;
}

export interface SecuritySettings {
  twoFactor: boolean;
  sessionTimeout: string;
  passwordExpiry: string;
  loginAttempts: string;
}

export interface SystemSettings {
  language: string;
  timezone: string;
  dateFormat: string;
  autoBackup: boolean;
  maintenanceMode: boolean;
  dataRetention: string;
}

export interface EnvironmentInfo {
  version: string;
  database: string;
  lastUpdate: string;
  environment: string;
}

const defaultBarangay: BarangayInfo = { name: '', municipality: '', province: '', region: '', captain: '', secretary: '', treasurer: '', phone: '', email: '', address: '', zipCode: '' };
const defaultNotifications: NotificationSettings = { emailAlerts: true, smsAlerts: false, newResident: true, certRequest: true, incidentReport: true, backupComplete: true, weeklyReport: false };
const defaultSecurity: SecuritySettings = { twoFactor: false, sessionTimeout: '30', passwordExpiry: '90', loginAttempts: '5' };
const defaultSystem: SystemSettings = { language: 'English', timezone: 'UTC', dateFormat: 'MM/DD/YYYY', autoBackup: true, maintenanceMode: false, dataRetention: '5 years' };

export function SettingsView() {
  const [activeTab, setActiveTab] = useState('Barangay Info');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  // Core settings models states
  const [barangayInfo, setBarangayInfo] = useState<BarangayInfo>(defaultBarangay);
  const [notifications, setNotifications] = useState<NotificationSettings>(defaultNotifications);
  const [security, setSecurity] = useState<SecuritySettings>(defaultSecurity);
  const [system, setSystem] = useState<SystemSettings>(defaultSystem);
  
  // Real-time metadata states
  const [envInfo, setEnvInfo] = useState<EnvironmentInfo>({
    version: '1.4.2',
    database: 'Supabase Postgres Cluster',
    lastUpdate: 'Synchronizing...',
    environment: 'Production Gateway'
  });

  useEffect(() => {
    loadSystemSettings();
  }, []);

  const loadSystemSettings = async () => {
    try {
      setLoading(true);
      const { data, error } = await supabase
        .from('system_settings')
        .select('*')
        .eq('id', 1)
        .maybeSingle();

      if (error) throw error;

      if (data) {
        if (data.barangay_info) setBarangayInfo(data.barangay_info as BarangayInfo);
        if (data.notification_settings) setNotifications(data.notification_settings as NotificationSettings);
        if (data.security_settings) setSecurity(data.security_settings as SecuritySettings);
        if (data.system_options) setSystem(data.system_options as SystemSettings);
        
        const lastUpdateParsed = new Date(data.updated_at).toLocaleString('en-US', {
          month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit'
        });
        
        setEnvInfo(prev => ({ ...prev, lastUpdate: lastUpdateParsed }));
      }
    } catch (err: any) {
      console.error('Error compiling network registry tables:', err.message);
      toast.error('Failed to parse system structural parameters configurations.');
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    try {
      setSaving(true);
      const { error } = await supabase
        .from('system_settings')
        .update({
          barangay_info: barangayInfo,
          notification_settings: notifications,
          security_settings: security,
          system_options: system,
          updated_at: new Date().toISOString()
        })
        .eq('id', 1);

      if (error) throw error;
      
      toast.success('System global variables initialized successfully');
      loadSystemSettings(); // Dynamic refresh to update timestamp layout feeds
    } catch (err: any) {
      toast.error('Failed to commit mutations map data arrays to remote cluster.');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-24 text-center text-slate-400 text-sm flex flex-col items-center justify-center gap-2">
        <Loader2 className="w-6 h-6 animate-spin text-blue-600" />
        Pulling system data dictionary variables and regional matrices...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <div>
          <h1 style={{ fontSize: '22px', fontWeight: 700, color: '#0f172a' }}>Settings</h1>
          <p style={{ fontSize: '13.5px', color: '#64748b', marginTop: '2px' }}>System configuration and infrastructure preferences</p>
        </div>
        <Button onClick={handleSave} disabled={saving} className="bg-blue-600 hover:bg-blue-700 gap-2 rounded-xl">
          {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : <Save className="w-4 h-4" />}
          {saving ? 'Saving...' : 'Save Changes'}
        </Button>
      </div>

      {/* Tabs Menu Navigation */}
      <div className="flex gap-1 bg-slate-100 p-1 rounded-xl w-fit">
        {tabs.map(tab => (
          <button key={tab} onClick={() => setActiveTab(tab)}
            className={`px-4 py-2 rounded-lg transition-all ${activeTab === tab ? 'bg-white shadow-sm' : 'hover:bg-white/50'}`}
            style={{ fontSize: '13.5px', fontWeight: activeTab === tab ? 600 : 400, color: activeTab === tab ? '#1e293b' : '#64748b' }}>
            {tab}
          </button>
        ))}
      </div>

      {/* Barangay Info Workspace */}
      {activeTab === 'Barangay Info' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl p-5 border border-slate-100" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
            <div className="flex items-center gap-2 mb-4">
              <Building className="w-4 h-4 text-blue-600" />
              <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>Barangay Identity</h3>
            </div>
            <div className="space-y-4">
              {[
                ['Barangay Name', 'name'],
                ['Municipality', 'municipality'],
                ['Province', 'province'],
                ['Region', 'region'],
              ].map(([label, key]) => (
                <div key={key}>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>{label}</label>
                  <input value={(barangayInfo as any)[key]}
                    onChange={e => setBarangayInfo({ ...barangayInfo, [key]: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              ))}
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 border border-slate-100" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
            <div className="flex items-center gap-2 mb-4">
              <Phone className="w-4 h-4 text-blue-600" />
              <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>Contact Information</h3>
            </div>
            <div className="space-y-4">
              {[
                ['Barangay Captain', 'captain'], 
                ['Secretary', 'secretary'], 
                ['Treasurer', 'treasurer'], 
                ['Phone', 'phone'], 
                ['Email', 'email'], 
                ['Address', 'address'], 
                ['ZIP Code', 'zipCode']
              ].map(([label, key]) => (
                <div key={key}>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>{label}</label>
                  <input value={(barangayInfo as any)[key]}
                    onChange={e => setBarangayInfo({ ...barangayInfo, [key]: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* Notifications Configuration View */}
      {activeTab === 'Notifications' && (
        <div className="bg-white rounded-2xl p-5 border border-slate-100 max-w-2xl" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
          <div className="flex items-center gap-2 mb-5">
            <Bell className="w-4 h-4 text-blue-600" />
            <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>Notification Preferences</h3>
          </div>
          <div className="space-y-4">
            {[
              ['Email Alerts', 'emailAlerts', 'Receive system alerts via email'],
              ['SMS Alerts', 'smsAlerts', 'Receive important alerts via SMS'],
              ['New Resident Registration', 'newResident', 'Alert when new resident is registered'],
              ['Certificate Request', 'certRequest', 'Alert on new certificate requests'],
              ['Incident Report', 'incidentReport', 'Alert when new incident is filed'],
              ['Backup Complete', 'backupComplete', 'Alert when backup completes'],
              ['Weekly Report', 'weeklyReport', 'Receive weekly summary email'],
            ].map(([label, key, desc]) => (
              <div key={key as string} className="flex items-center justify-between py-3 border-b border-slate-50">
                <div>
                  <p style={{ fontSize: '13.5px', fontWeight: 500, color: '#1e293b' }}>{label}</p>
                  <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '1px' }}>{desc}</p>
                </div>
                <Switch
                  checked={(notifications as any)[key as string]}
                  onCheckedChange={v => setNotifications({ ...notifications, [key as string]: v })}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Security Policies Configuration */}
      {activeTab === 'Security' && (
        <div className="bg-white rounded-2xl p-5 border border-slate-100 max-w-2xl" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
          <div className="flex items-center gap-2 mb-5">
            <Lock className="w-4 h-4 text-blue-600" />
            <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>Security Settings</h3>
          </div>
          <div className="space-y-4">
            <div className="flex items-center justify-between py-3 border-b border-slate-50">
              <div>
                <p style={{ fontSize: '13.5px', fontWeight: 500, color: '#1e293b' }}>Two-Factor Authentication</p>
                <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '1px' }}>Require 2FA for all user logins</p>
              </div>
              <Switch checked={security.twoFactor} onCheckedChange={v => setSecurity({ ...security, twoFactor: v })} />
            </div>
            {[
              ['Session Timeout (minutes)', 'sessionTimeout'],
              ['Password Expiry (days)', 'passwordExpiry'],
              ['Max Login Attempts', 'loginAttempts'],
            ].map(([label, key]) => (
              <div key={key}>
                <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>{label}</label>
                <input type="number" value={(security as any)[key]}
                  onChange={e => setSecurity({ ...security, [key]: e.target.value })}
                  className="w-32 px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Global Regional & Engine Options */}
      {activeTab === 'System' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <div className="bg-white rounded-2xl p-5 border border-slate-100" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
            <div className="flex items-center gap-2 mb-5">
              <Globe className="w-4 h-4 text-blue-600" />
              <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>Regional Settings</h3>
            </div>
            <div className="space-y-4">
              {[
                ['Language', 'language', ['English', 'Filipino']],
                ['Timezone', 'timezone', ['Asia/Manila (GMT+8)', 'UTC']],
                ['Date Format', 'dateFormat', ['MM/DD/YYYY', 'DD/MM/YYYY', 'YYYY-MM-DD']],
                ['Data Retention', 'dataRetention', ['1 year', '3 years', '5 years', '10 years', 'Permanent']],
              ].map(([label, key, opts]) => (
                <div key={key as string}>
                  <label style={{ fontSize: '12.5px', fontWeight: 600, color: '#374151', display: 'block', marginBottom: '4px' }}>{label}</label>
                  <select value={(system as any)[key as string]}
                    onChange={e => setSystem({ ...system, [key as string]: e.target.value })}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-slate-50 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500">
                    {(opts as string[]).map(o => <option key={o}>{o}</option>)}
                  </select>
                </div>
              ))}
            </div>
          </div>
          <div className="bg-white rounded-2xl p-5 border border-slate-100" style={{ boxShadow: '0 1px 8px rgba(0,0,0,0.05)' }}>
            <div className="flex items-center gap-2 mb-5">
              <Database className="w-4 h-4 text-blue-600" />
              <h3 style={{ fontSize: '14px', fontWeight: 600, color: '#0f172a' }}>System Options</h3>
            </div>
            <div className="space-y-4">
              {[
                ['Auto Backup', 'autoBackup', 'Daily automatic data backup'],
                ['Maintenance Mode', 'maintenanceMode', 'Disable access for non-admins'],
              ].map(([label, key, desc]) => (
                <div key={key as string} className="flex items-center justify-between py-3 border-b border-slate-50">
                  <div>
                    <p style={{ fontSize: '13.5px', fontWeight: 500, color: '#1e293b' }}>{label}</p>
                    <p style={{ fontSize: '12px', color: '#94a3b8', marginTop: '1px' }}>{desc}</p>
                  </div>
                  <Switch checked={(system as any)[key as string]}
                    onCheckedChange={v => setSystem({ ...system, [key as string]: v })} />
                </div>
              ))}
              <div className="p-3 bg-slate-50 rounded-xl mt-4">
                <p style={{ fontSize: '13px', fontWeight: 600, color: '#1e293b', marginBottom: '8px' }}>System Information</p>
                {[
                  ['Version', envInfo.version], 
                  ['Database Cluster', envInfo.database], 
                  ['Last Sync Point', envInfo.lastUpdate], 
                  ['Environment Tier', envInfo.environment]
                ].map(([k, v]) => (
                  <div key={k} className="flex justify-between py-1">
                    <span style={{ fontSize: '12px', color: '#64748b' }}>{k}</span>
                    <span style={{ fontSize: '12px', fontWeight: 500, color: '#1e293b' }}>{v}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}