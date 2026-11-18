import React, { useState } from "react";
import logo from "../../../assets/pitbull-admin-logo.png";
import { GiHamburgerMenu } from "react-icons/gi";
import SideNavbar from "./SideNavbar";

const SmallDeviceNavbar = () => {
  const [showSideNavbar, setShowSideNavbar] = useState(false);
  const toggleSideNavbar = () => {
    setShowSideNavbar(!showSideNavbar);
  };

  return (
    <div className="pitbull-admin-mobile-header lg:hidden p-5 shadow-lg z-10 flex items-center justify-between">
      <div className="w-32 flex items-center">
        <img src={logo} alt="PITBULL" className="w-full h-auto object-contain" />
      </div>
      <div
        className="pitbull-admin-menu-trigger text-xl text-gray-500 active:text-black"
        onClick={toggleSideNavbar}
      >
        <GiHamburgerMenu />
      </div>

      <div
        className={`side-navbar-admin ${
          showSideNavbar ? "show" : ""
        } absolute top-0 left-0  bg-opacity-40`}
        onClick={toggleSideNavbar}
      >
        <div className="pitbull-admin-mobile-drawer h-screen w-fit bg-gray-100 px-5 py-3 flex-shrink-0 border-r border-r-gray-300 shadow-lg pt-5">
          <SideNavbar />
        </div>
      </div>
    </div>
  );
};

export default SmallDeviceNavbar;
