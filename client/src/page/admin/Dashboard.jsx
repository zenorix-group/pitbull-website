import React from "react";
import SideNavbar from "./Components/SideNavbar";
import { Link, Navigate, Outlet, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";
import SmallDeviceNavbar from "./Components/SmallDeviceNavbar";
import { ExternalLink } from "lucide-react";

const Dashboard = () => {
  const { user, loading } = useSelector((state) => state.user);
  const { pathname, search } = useLocation();
  const login = `/admin/login?${new URLSearchParams({ redirect: pathname + search })}`;
  const isAdminHome = pathname === "/admin" || pathname === "/admin/";
  if (!user && (loading || localStorage.getItem("token"))) return <p role="status">Checking your session…</p>;
  if (!["admin", "superAdmin"].includes(user?.role)) return <Navigate to={login} replace />;

  return (
    <div className="pitbull-admin flex lg:flex-row flex-col h-screen overflow-hidden bg-gray-50">
      {user.preview && (
        <div className="pitbull-admin-demo-banner fixed top-0 left-0 right-0 z-50 px-4 py-2 text-center text-xs font-semibold shadow-sm">
          DEMO PREVIEW · <Link className="underline" to={login}>Admin sign-in</Link> is required to save changes.
        </div>
      )}
      <SmallDeviceNavbar />
      {!isAdminHome && (
        <a
          className="pitbull-admin-storefront-button"
          href="/storefront"
          target="_blank"
          rel="noreferrer"
          aria-label="Open storefront in a new tab"
        >
          <ExternalLink size={16} />
          <span>View storefront</span>
        </a>
      )}
      <div className="pitbull-admin-sidebar-wrap hidden lg:block p-4 flex-shrink-0 h-full overflow-y-auto">
        <SideNavbar />
      </div>
      <div className="pitbull-admin-content flex-1 h-full overflow-y-auto">
        <Outlet />
      </div>
    </div>
  );
};

export default Dashboard;
