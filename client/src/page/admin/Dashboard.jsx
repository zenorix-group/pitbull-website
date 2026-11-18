import React, { useEffect } from "react";
import SideNavbar from "./Components/SideNavbar";
import { Outlet, useNavigate } from "react-router-dom";
import { useSelector } from "react-redux";
import SmallDeviceNavbar from "./Components/SmallDeviceNavbar";

const Dashboard = () => {
  const { user } = useSelector((state) => state.user);
  const navigate = useNavigate();

  useEffect(() => {
    if (!user) {
      navigate("/");
    }
  }, [user]);

  return (
    <div className="pitbull-admin flex lg:flex-row flex-col h-screen overflow-hidden bg-gray-50">
      {import.meta.env.VITE_DEMO_MODE === "true" && (
        <div className="pitbull-admin-demo-banner fixed top-0 left-0 right-0 z-50 px-4 py-2 text-center text-xs font-semibold shadow-sm">
          DEMO PREVIEW — authentication and database actions are disabled
        </div>
      )}
      <SmallDeviceNavbar />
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
