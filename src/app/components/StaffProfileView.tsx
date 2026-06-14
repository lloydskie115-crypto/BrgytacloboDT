import React, { useState, useEffect, useRef } from 'react';
import { User, Mail, Phone, MapPin, Briefcase, Shield, Camera, Edit, Lock, Save, CheckCircle, AlertCircle, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabaseClient.ts';

export function StaffProfileView() {
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  
  const [formData, setFormData] = useState({
    fullName: '',
    position: '',
    email: '',
    phone: '',
    assignedOffice: '',
    address: '',
    avatarUrl: '', // Track profile photo link here
  });

  const [passwordData, setPasswordData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });

  useEffect(() => {
    fetchUserProfile();
  }, []);

  const fetchUserProfile = async () => {
    try {
      setLoading(true);
      const { data: { user }, error } = await supabase.auth.getUser();
      if (error) throw error;

      if (user) {
        setFormData({
          fullName: user.user_metadata?.full_name || 'Anonymous User',
          position: user.user_metadata?.position || 'Barangay Staff',
          email: user.email || '',
          phone: user.user_metadata?.phone || user.phone || '',
          assignedOffice: user.user_metadata?.assigned_office || 'Office of the Barangay Secretary',
          address: user.user_metadata?.address || '',
          avatarUrl: user.user_metadata?.avatar_url || '',
        });
      }
    } catch (error: any) {
      toast.error(error.message || 'Failed to retrieve cloud session profiles.');
    } finally {
      setLoading(false);
    }
  };

  // Profile Picture Upload Handler
  const handleAvatarUpload = async (event: React.ChangeEvent<HTMLInputElement>) => {
    try {
      setUploading(true);
      if (!event.target.files || event.target.files.length === 0) {
        throw new Error('You must select an image to upload.');
      }

      const file = event.target.files[0];
      const fileExt = file.name.split('.').pop();
      
      // Fetch current logged-in user to name the file safely
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error('No active user session detected.');

      // Build unique file path using user ID and timestamps to prevent browser caching issues
      const filePath = `${user.id}-${Math.random()}.${fileExt}`;

      // 1. Upload binary file payload to Supabase Bucket
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(filePath, file, { upsert: true });

      if (uploadError) throw uploadError;

      // 2. Fetch public address generation URL
      const { data: { publicUrl } } = supabase.storage
        .from('avatars')
        .getPublicUrl(filePath);

      // 3. Save this url string inside user metadata records
      const { error: updateError } = await supabase.auth.updateUser({
        data: { avatar_url: publicUrl }
      });

      if (updateError) throw updateError;

      // Update local state views immediately
      setFormData(prev => ({ ...prev, avatarUrl: publicUrl }));
      toast.success('Avatar image updated successfully!');
    } catch (error: any) {
      toast.error(error.message || 'Failed uploading avatar asset.');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveProfile = async () => {
    try {
      setLoading(true);
      const { error } = await supabase.auth.updateUser({
        email: formData.email,
        data: {
          full_name: formData.fullName,
          position: formData.position,
          phone: formData.phone,
          address: formData.address,
          assigned_office: formData.assignedOffice,
        }
      });

      if (error) throw error;
      toast.success('Profile configurations saved!');
      setIsEditing(false);
    } catch (error: any) {
      toast.error(error.message || 'Error executing profiles patch.');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async () => {
    if (!passwordData.newPassword || passwordData.newPassword !== passwordData.confirmPassword) {
      toast.error('Passwords mismatch or fields incomplete.');
      return;
    }
    try {
      const { error } = await supabase.auth.updateUser({ password: passwordData.newPassword });
      if (error) throw error;
      toast.success('Password updated successfully!');
      setShowPasswordModal(false);
      setPasswordData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (error: any) {
      toast.error(error.message);
    }
  };

  const permissions = [
    { name: 'Manage Residents', allowed: true },
    { name: 'Manage Households', allowed: true },
    { name: 'Manage Documents', allowed: true },
    { name: 'Process Certificates', allowed: true },
    { name: 'Manage Incidents', allowed: true },
    { name: 'Generate Reports', allowed: true },
    { name: 'User Management', allowed: false },
  ];

  if (loading && !isEditing) {
    return (
      <div className="py-32 flex flex-col items-center justify-center gap-3">
        <Loader2 className="w-8 h-8 animate-spin text-blue-600" />
        <p className="text-sm font-medium text-gray-500">Syncing database changes...</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="bg-white rounded-2xl p-6 shadow-sm border border-gray-200">
        <h1 className="text-2xl font-bold text-gray-900">Staff Profile</h1>
        <p className="text-gray-600 mt-1">Manage your identity profiles</p>
      </div>

      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 overflow-hidden">
        <div className="h-32 bg-gradient-to-r from-[#1E40AF] to-[#3B82F6] relative">
          <div className="absolute -bottom-16 left-8">
            <div className="relative">
              
              {/* HIDDEN FILE INPUT TRIGGER */}
              <input 
                type="file" 
                ref={fileInputRef} 
                onChange={handleAvatarUpload} 
                accept="image/*" 
                className="hidden" 
                disabled={uploading}
              />

              {/* PROFILE IMAGE VIEWPORT PANEL */}
              <div className="w-32 h-32 bg-gray-100 rounded-2xl border-4 border-white shadow-lg flex items-center justify-center overflow-hidden">
                {formData.avatarUrl ? (
                  <img src={formData.avatarUrl} alt="Avatar Profile" className="w-full h-full object-cover" />
                ) : (
                  <User className="w-16 h-16 text-gray-400" />
                )}
                
                {uploading && (
                  <div className="absolute inset-0 bg-black/40 flex items-center justify-center rounded-2xl">
                    <Loader2 className="w-6 h-6 animate-spin text-white" />
                  </div>
                )}
              </div>

              <button 
                onClick={() => fileInputRef.current?.click()}
                disabled={uploading}
                className="absolute bottom-2 right-2 w-10 h-10 bg-[#3B82F6] rounded-full flex items-center justify-center text-white shadow-lg hover:bg-[#1E40AF] transition-colors"
              >
                <Camera className="w-5 h-5" />
              </button>
            </div>
          </div>
        </div>

        <div className="pt-20 pb-6 px-8">
          <div className="flex items-start justify-between mb-6">
            <div>
              <h2 className="text-2xl font-bold text-gray-900">{formData.fullName}</h2>
              <p className="text-gray-600 mt-1">{formData.position}</p>
              <div className="mt-2 inline-block px-3 py-1 bg-blue-100 text-blue-700 rounded-full text-sm font-medium">
                STAFF ACCESS
              </div>
            </div>
            {!isEditing ? (
              <button onClick={() => setIsEditing(true)} className="px-4 py-2 bg-[#3B82F6] text-white rounded-xl font-medium hover:bg-[#1E40AF] flex items-center gap-2">
                <Edit className="w-4 h-4" /> Edit Profile
              </button>
            ) : (
              <div className="flex gap-2">
                <button onClick={() => { setIsEditing(false); fetchUserProfile(); }} className="px-4 py-2 bg-gray-200 text-gray-700 rounded-xl font-medium hover:bg-gray-300">
                  Cancel
                </button>
                <button onClick={handleSaveProfile} className="px-4 py-2 bg-green-600 text-white rounded-xl font-medium hover:bg-green-700 flex items-center gap-2">
                  <Save className="w-4 h-4" /> Save Changes
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2"><User className="w-4 h-4 text-gray-400"/> Full Legal Name</label>
              <input type="text" value={formData.fullName} onChange={(e) => setFormData({ ...formData, fullName: e.target.value })} disabled={!isEditing} className="w-full px-4 py-3 border border-gray-300 rounded-xl bg-gray-50 disabled:bg-gray-100 outline-none" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2"><Mail className="w-4 h-4 text-gray-400"/> Email Address</label>
              <input type="email" value={formData.email} onChange={(e) => setFormData({ ...formData, email: e.target.value })} disabled={!isEditing} className="w-full px-4 py-3 border border-gray-300 rounded-xl bg-gray-50 disabled:bg-gray-100 outline-none" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2"><Phone className="w-4 h-4 text-gray-400"/> Contact Number</label>
              <input type="tel" value={formData.phone} onChange={(e) => setFormData({ ...formData, phone: e.target.value })} disabled={!isEditing} className="w-full px-4 py-3 border border-gray-300 rounded-xl bg-gray-50 disabled:bg-gray-100 outline-none" />
            </div>
            <div className="space-y-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2"><Briefcase className="w-4 h-4 text-gray-400"/> Assigned Office</label>
              <input type="text" value={formData.assignedOffice} onChange={(e) => setFormData({ ...formData, assignedOffice: e.target.value })} disabled={!isEditing} className="w-full px-4 py-3 border border-gray-300 rounded-xl bg-gray-50 disabled:bg-gray-100 outline-none" />
            </div>
            <div className="space-y-2 md:col-span-2">
              <label className="text-sm font-medium text-gray-700 flex items-center gap-2"><MapPin className="w-4 h-4 text-gray-400"/> Address</label>
              <input type="text" value={formData.address} onChange={(e) => setFormData({ ...formData, address: e.target.value })} disabled={!isEditing} className="w-full px-4 py-3 border border-gray-300 rounded-xl bg-gray-50 disabled:bg-gray-100 outline-none" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}