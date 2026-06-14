import React, { useState, useEffect } from "react";
import {
  Search,
  Bell,
  ChevronDown,
  Menu,
  User,
  LogOut,
} from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "./ui/dropdown-menu";
import { toast } from "sonner";
import { supabase } from "@/lib/supabaseClient";

/**
 * Notification mock (Ready for real-time Supabase Postgres Changes listeners later)
 */
const notifications = [
  {
    id: 1,
    text: "New resident registration submitted",
    time: "2 min ago",
    unread: true,
  },
  {
    id: 2,
    text: "Certificate request received",
    time: "15 min ago",
    unread: true,
  },
  {
    id: 3,
    text: "Blotter report updated",
    time: "1 hr ago",
    unread: false,
  },
];

interface TopNavbarProps {
  onMenuToggle: () => void;
  onNavigate: (view: string) => void;
}

export function TopNavbar({
  onMenuToggle,
  onNavigate,
}: TopNavbarProps) {
  const [currentTime, setCurrentTime] = useState(new Date());
  const [userProfile, setUserProfile] = useState({
    name: "Loading...",
  });

  // Fetch active user auth session on layout mount
  useEffect(() => {
    fetchActiveUser();

    // Setup an auth listener to clear/reset states if the session changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        mapUserData(session.user);
      } else {
        setUserProfile({ name: "Guest User" });
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  // Sync real-time clock tickers
  useEffect(() => {
    const t = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const fetchActiveUser = async () => {
    try {
      const { data: { user }, error } = await supabase.auth.getUser();
      
      // Explicitly capture backend 403 authorization statuses before standard error bubble throw
      if (error) {
        if (error.status === 403 || error.message.includes("sub claim")) {
          handleOrphanedSessionReset();
          return;
        }
        throw error;
      }
      
      if (user) {
        mapUserData(user);
      }
    } catch (error: any) {
      console.error("Auth initialization error:", error.message);
      setUserProfile({ name: "Guest User" });
    }
  };

  /**
   * Safely unwinds corrupted or deleted user token references out of the browser
   * to mitigate endless 403 loop cascades against Supabase Auth endpoints.
   */
  const handleOrphanedSessionReset = async () => {
    console.warn("Stale or deleted user account reference detected. Cleaning local storage credentials...");
    try {
      // Clear all potential client storage layers
      localStorage.clear();
      sessionStorage.clear();
      
      // Silently request a cleanup from GoTrue client
      await supabase.auth.signOut();
    } catch (cleanError) {
      console.error("Error during token cache eviction:", cleanError);
    } finally {
      setUserProfile({ name: "Session Expired" });
      toast.error("Your user record was altered or removed. Please log in again.");
      onNavigate("login");
    }
  };

  const mapUserData = (user: any) => {
    setUserProfile({
      name: user.user_metadata?.full_name || user.email?.split("@")[0] || "User",
    });
  };

  const handleLogout = async () => {
    try {
      const { error } = await supabase.auth.signOut();
      if (error) throw error;
      
      localStorage.clear();
      sessionStorage.clear();
      
      toast.success("Session closed safely.");
      onNavigate("login"); // Routes user back to your system access gateway view
    } catch (error: any) {
      toast.error(error.message || "Failed to terminate session securely.");
    }
  };

  const fmtTime = (d: Date) =>
    d.toLocaleTimeString("en-PH", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });

  const fmtDate = (d: Date) =>
    d.toLocaleDateString("en-PH", {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
    });

  const unreadCount = notifications.filter((n) => n.unread).length;

  // Compute profile layout elements dynamically with safety checks
  const initials = (userProfile.name || "")
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2) || "U";

  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center px-4 gap-3 sticky top-0 z-30 shadow-sm">

      {/* Mobile Menu Toggle */}
      <button
        onClick={onMenuToggle}
        className="lg:hidden p-2 rounded-lg hover:bg-slate-100"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Global Lookup Command Input */}
      <div className="flex-1 max-w-lg relative">
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          placeholder="Search residents, documents..."
          className="w-full pl-9 pr-4 py-2 bg-slate-50 border rounded-xl text-sm focus:ring-2 focus:ring-blue-500 outline-none"
        />
      </div>

      <div className="flex items-center gap-2 ml-auto">

        {/* Date & Time Displays */}
        <div className="hidden xl:flex flex-col items-end">
          <span className="text-sm font-semibold text-blue-700">
            {fmtTime(currentTime)}
          </span>
          <span className="text-xs text-slate-500">
            {fmtDate(currentTime)}
          </span>
        </div>

        {/* Notification Bell Dropdowns */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="relative p-2 hover:bg-slate-100 rounded-xl transition-colors">
              <Bell className="w-5 h-5 text-slate-600" />
              {unreadCount > 0 && (
                <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs w-4 h-4 rounded-full flex items-center justify-center">
                  {unreadCount}
                </span>
              )}
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent className="w-80" align="end">
            <div className="p-3 border-b font-semibold text-slate-700">
              Notifications
            </div>
            {notifications.map((n) => (
              <div
                key={n.id}
                className="p-3 hover:bg-slate-50 border-b last:border-0 transition-colors cursor-pointer"
              >
                <p className="text-sm text-slate-700">{n.text}</p>
                <p className="text-xs text-slate-400 mt-1">{n.time}</p>
              </div>
            ))}
          </DropdownMenuContent>
        </DropdownMenu>

        {/* Profile Dropdown Action Controls */}
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button className="flex items-center gap-2 px-2 py-1 rounded-xl hover:bg-slate-100 transition-colors outline-none">
              
              {/* Contextual Avatar Coloring - Fixed for Staff Layouts */}
              <div className="w-8 h-8 rounded-full flex items-center justify-center text-white font-bold text-xs shadow-inner bg-gradient-to-br from-emerald-500 to-teal-700">
                {initials}
              </div>

              {/* Account Signature Meta Labels */}
              <div className="hidden md:block text-left">
                <p className="text-sm font-semibold text-slate-800 max-w-[120px] truncate">
                  {userProfile.name}
                </p>
                <p className="text-xs text-slate-500">
                  Barangay Staff
                </p>
              </div>

              <ChevronDown className="w-4 h-4 text-slate-400 hidden md:block" />
            </button>
          </DropdownMenuTrigger>

          <DropdownMenuContent align="end" className="w-48">
            <DropdownMenuItem 
              onClick={() => onNavigate("staff-profile")} 
              className="gap-2 cursor-pointer"
            >
              <User className="w-4 h-4 text-slate-500" /> Account Profile
            </DropdownMenuItem>

            <DropdownMenuSeparator />

            <DropdownMenuItem 
              onClick={handleLogout} 
              className="gap-2 cursor-pointer text-red-600 focus:text-red-600 focus:bg-red-50"
            >
              <LogOut className="w-4 h-4" /> End Session
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>

      </div>
    </header>
  );
}