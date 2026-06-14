import React, { useState, useEffect } from "react";
import { Toaster, toast } from "sonner";
import { supabase } from "@/lib/supabaseClient"; 

import { LoginView } from "./components/LoginView";
import { Sidebar } from "./components/Sidebar";
import { StaffSidebar } from "./components/StaffSidebar";
import { TopNavbar } from "./components/TopNavbar";

import { DashboardView } from "./components/DashboardView";
import { StaffDashboardView } from "./components/StaffDashboardView";
import { StaffProfileView } from "./components/StaffProfileView";

import { ResidentsView } from "./components/ResidentsView";
import { HouseholdsView } from "./components/HouseholdsView";
import { DocumentsView } from "./components/DocumentsView";
import { CertificatesView } from "./components/CertificatesView";
import { IncidentsView } from "./components/IncidentsView";
import { ProjectsView } from "./components/ProjectsView";
import { ReportsView } from "./components/ReportsView";
import { DataManagementView } from "./components/DataManagementView";
import { NotificationsView } from "./components/NotificationsView";
import { UserManagementView } from "./components/UserManagementView";
import { BackupView } from "./components/BackupView";
import { SettingsView } from "./components/SettingsView";

type AdminView =
  | "dashboard"
  | "residents"
  | "households"
  | "documents"
  | "certificates"
  | "incidents"
  | "projects"
  | "reports"
  | "data"
  | "notifications"
  | "users"
  | "backup"
  | "settings";

type StaffView =
  | "staff-dashboard"
  | "residents"
  | "households"
  | "documents"
  | "certificates"
  | "incidents"
  | "projects"
  | "reports"
  | "notifications"
  | "staff-profile";

type UserRole = "admin" | "staff" | null;

interface User {
  id: string;
  email: string;
  name: string;
  role: "admin" | "staff";
}

const adminViewComponents: Record<AdminView, React.ComponentType<any>> = {
  dashboard: DashboardView,
  residents: ResidentsView,
  households: HouseholdsView,
  documents: DocumentsView,
  certificates: CertificatesView,
  incidents: IncidentsView,
  projects: ProjectsView,
  reports: ReportsView,
  data: DataManagementView,
  notifications: NotificationsView,
  users: UserManagementView,
  backup: BackupView,
  settings: SettingsView,
};

const staffViewComponents: Record<StaffView, React.ComponentType<any>> = {
  "staff-dashboard": StaffDashboardView,
  residents: ResidentsView,
  households: HouseholdsView,
  documents: DocumentsView,
  certificates: CertificatesView,
  incidents: IncidentsView,
  projects: ProjectsView,
  reports: ReportsView,
  notifications: NotificationsView,
  "staff-profile": StaffProfileView,
};

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [userRole, setUserRole] = useState<UserRole>(null);
  const [user, setUser] = useState<User | null>(null);
  
  // Set initial view to empty string to prevent early routing races before profile verification
  const [currentView, setCurrentView] = useState<string>("");
  
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [isInitializing, setIsInitializing] = useState(true);

  useEffect(() => {
    const initializeAuthEngine = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        
        if (session?.user) {
          await verifyAndRouteProfile(session.user);
        } else {
          clearLocalSession();
        }
      } catch (err) {
        console.error("Critical identity sync failure:", err);
        clearLocalSession();
      } finally {
        setIsInitializing(false);
      }
    };

    initializeAuthEngine();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
      if ((event === "SIGNED_IN" || event === "TOKEN_REFRESHED") && session?.user) {
        await verifyAndRouteProfile(session.user);
      } else if (event === "SIGNED_OUT") {
        clearLocalSession();
      }
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  const verifyAndRouteProfile = async (authUser: any) => {
    try {
      const { data: profile, error } = await supabase
        .from("profiles")
        .select("role, email")
        .eq("id", authUser.id)
        .maybeSingle();

      if (error) throw error;

      const assignedRole = profile?.role || authUser.app_metadata?.role || authUser.user_metadata?.role;

      if (!assignedRole) {
        toast.error("Your account profile could not be verified in the database matrix.");
        await supabase.auth.signOut();
        clearLocalSession();
        return;
      }

      const activeUser: User = {
        id: authUser.id,
        email: authUser.email || profile?.email || "",
        name: authUser.user_metadata?.full_name || (assignedRole === "admin" ? "Administrator" : "Staff User"),
        role: assignedRole as "admin" | "staff",
      };

      setUserRole(assignedRole as UserRole);
      setUser(activeUser);
      setIsAuthenticated(true);

      // Enforce strict role checks over saved local storage strings
      const savedRoute = localStorage.getItem("barangay_session_route");
      const defaultView = assignedRole === "admin" ? "dashboard" : "staff-dashboard";

      if (assignedRole === "staff") {
        const restrictedViews = ["dashboard", "users", "backup", "settings", "data"];
        if (savedRoute && !restrictedViews.includes(savedRoute) && savedRoute in staffViewComponents) {
          setCurrentView(savedRoute);
        } else {
          setCurrentView(defaultView);
          localStorage.setItem("barangay_session_route", defaultView);
        }
      } else {
        if (savedRoute && savedRoute in adminViewComponents) {
          setCurrentView(savedRoute);
        } else {
          setCurrentView(defaultView);
          localStorage.setItem("barangay_session_route", defaultView);
        }
      }
    } catch (err: any) {
      console.error("Matrix profile error:", err.message);
      toast.error("Identity verification failure encountered.");
      clearLocalSession();
    }
  };

  const clearLocalSession = () => {
    localStorage.removeItem("barangay_session_route");
    setIsAuthenticated(false);
    setUserRole(null);
    setUser(null);
    setCurrentView("");
  };

  const handleLogin = (role: "admin" | "staff") => {
    toast.success(`Authenticating matrix pathways...`);
  };

  const handleLogout = async () => {
    try {
      await supabase.auth.signOut();
      clearLocalSession();
      toast.success("Logged out successfully");
    } catch (err: any) {
      toast.error("Failed to disconnect cloud session.");
    }
  };

  const navigate = (view: string) => {
    if (userRole === "staff") {
      const restrictedViews = ["dashboard", "users", "backup", "settings", "data"];
      if (restrictedViews.includes(view)) {
        toast.error("Access denied: Admin only feature");
        return;
      }
    }
    
    localStorage.setItem("barangay_session_route", view);
    setCurrentView(view);
  };

  if (isInitializing) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50">
        <div className="w-9 h-9 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <>
        <Toaster position="top-right" />
        <LoginView onLogin={handleLogin} />
      </>
    );
  }

  // Safe, isolated conditional dynamic layout mapping
  const CurrentView =
    userRole === "admin"
      ? adminViewComponents[currentView as AdminView] || DashboardView
      : staffViewComponents[currentView as StaffView] || StaffDashboardView;

  return (
    <div
      className="flex h-screen overflow-hidden"
      style={{ background: "#f1f5f9" }}
    >
      <Toaster position="top-right" />

      {userRole === "admin" ? (
        <Sidebar
          currentView={currentView}
          onNavigate={navigate}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onLogout={handleLogout}
        />
      ) : (
        <StaffSidebar
          currentView={currentView}
          onNavigate={navigate}
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          onLogout={handleLogout}
        />
      )}

      <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
        {/* Render TopNavbar strictly for non-admin users (Staff Layout context) */}
        {userRole !== "admin" && (
          <TopNavbar
            onMenuToggle={() => setSidebarOpen((prev) => !prev)}
            onNavigate={navigate}
          />
        )}

        <main className="flex-1 overflow-y-auto p-4 md:p-6">
          <CurrentView onNavigate={navigate} />
        </main>
      </div>
    </div>
  );
}