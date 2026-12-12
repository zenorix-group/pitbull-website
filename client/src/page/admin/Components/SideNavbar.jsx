import React, { useState, useEffect, useId } from "react";
import logo from "../../../assets/pitbull-admin-logo.png";
import { NavLink, useNavigate, useLocation, matchPath } from "react-router-dom";
import {
  Home,
  BarChart3,
  Package,
  Grid3X3,
  ShoppingBag,
  CreditCard,
  LogOut,
  Users,
  HelpCircle,
  ChevronLeft,
  ChevronRight,
  ChevronDown,
  Ticket,
  Image,
  Clock,
  Settings as SettingsIcon,
  BriefcaseBusiness,
  ExternalLink,
  Megaphone,
  Boxes,
  Receipt,
  UserRound,
  LayoutTemplate,
  ShieldCheck,
  Sun,
  Moon,
} from "lucide-react";
import useAdminTheme from "../useAdminTheme";
import { useDispatch, useSelector } from "react-redux";
import { logout } from "../../../redux/actions/userActions";
import axios from "axios";
import { URL } from "../../../Common/api";

/*
 * Sidebar groups. Each item: { label, to, icon, perm?, end?, external?, superOnly?, badge? }
 * - perm: permission key checked with isVisible(); omitted = always visible
 * - superOnly: only for a real (non-preview) super admin
 * - badge: "orders" shows the unread order count
 */
const GROUPS = [
  {
    id: "catalog", label: "Catalog", icon: Boxes, items: [
      { label: "Products", to: "/admin/products", icon: Package, perm: "products" },
      { label: "Categories", to: "/admin/categories", icon: Grid3X3, perm: "categories" },
    ],
  },
  {
    id: "sales", label: "Sales", icon: Receipt, items: [
      { label: "Orders", to: "/admin/orders", icon: ShoppingBag, perm: "orders", end: true, badge: "orders" },
      { label: "Non-Completed", to: "/admin/orders/pending", icon: Clock, perm: "orders" },
      { label: "Payments", to: "/admin/payments", icon: CreditCard, perm: "payments" },
      { label: "Voucher Codes", to: "/admin/coupon", icon: Ticket, perm: "coupons" },
      { label: "Reports", to: "/admin/reports", icon: BarChart3, perm: "reports" },
    ],
  },
  {
    id: "customers", label: "Customers", icon: UserRound, items: [
      { label: "Users", to: "/admin/customers", icon: Users, perm: "users" },
      { label: "Business Enquiries", to: "/admin/enquiries", icon: BriefcaseBusiness, perm: "enquiries" },
    ],
  },
  {
    id: "content", label: "Storefront content", icon: LayoutTemplate, items: [
      { label: "Banners", to: "/admin/banner", icon: Image, perm: "banners" },
      { label: "Homepage text", to: "/admin/homepage", icon: LayoutTemplate, superOnly: true },
      { label: "Announcement", to: "/admin/announcement", icon: Megaphone, perm: "announcements" },
      { label: "FAQs", to: "/admin/faqs", icon: HelpCircle, perm: "faqs" },
      { label: "Popup Settings", to: "/admin/settings", icon: SettingsIcon, perm: "settings" },
    ],
  },
  {
    id: "team", label: "Team & help", icon: ShieldCheck, items: [
      { label: "Staff accounts", to: "/admin/manageAdmins", icon: Users, superOnly: true },
      { label: "Staff guide", to: "/admin/help", icon: HelpCircle },
      { label: "View storefront", to: "/collections", icon: ExternalLink, external: true },
    ],
  },
];

const isItemActive = (item, pathname) =>
  !item.external && !!matchPath({ path: item.to, end: !!item.end }, pathname);

const linkClass = (isExpanded, isActive) =>
  `flex items-center rounded-lg text-sm font-medium transition-colors relative group ${isExpanded ? "gap-3 px-4 py-2.5" : "justify-center px-2 py-3"
  } ${isActive ? "bg-gray-100 text-gray-900" : "text-gray-600 hover:bg-gray-50 hover:text-gray-900"}`;

const SideNavbar = () => {
  const { user } = useSelector((state) => state.user);
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();
  const [isExpanded, setIsExpanded] = useState(true);
  const [unreadOrderCount, setUnreadOrderCount] = useState(0);
  // Only one sidebar group may be open at a time (null = all closed).
  const [openGroup, setOpenGroup] = useState(null);
  const idPrefix = useId();
  const { theme, toggleTheme } = useAdminTheme();
  const isLight = theme === "light";

  // Fetch unread order count for super admin
  useEffect(() => {
    const fetchUnreadCount = async () => {
      if (user?.role === "superAdmin" && !user.preview) {
        try {
          const res = await axios.get(`${URL}/admin/unread-orders-count`, {
            withCredentials: true,
          });
          if (res.data) {
            setUnreadOrderCount(res.data.count || 0);
          }
        } catch (error) {
          console.error("Failed to fetch unread order count:", error);
        }
      }
    };

    fetchUnreadCount();

    // Refresh count every 30 seconds and when navigating back from order details
    const interval = setInterval(fetchUnreadCount, 30000);
    return () => clearInterval(interval);
  }, [user, location.pathname]);

  // Open the group that holds the current page (closing any other).
  useEffect(() => {
    const active = GROUPS.find((group) => group.items.some((item) => isItemActive(item, location.pathname)));
    if (active) setOpenGroup(active.id);
  }, [location.pathname]);

  const handleLogout = async () => {
    if (user?.preview) {
      navigate("/", { replace: true });
      return;
    }
    try {
      await dispatch(logout()).unwrap();
    } finally {
      navigate("/admin/login", { replace: true });
    }
  };

  const toggleSidebar = () => {
    setIsExpanded(!isExpanded);
  };

  // Determine if a sidebar item should be visible for the current user
  const isVisible = (key) => {
    if (!user) return false;
    if (user.role === "superAdmin") return true;
    if (key === "settings") return false;
    if (!user.permissions || !Array.isArray(user.permissions)) return false;
    // allow section-level permission (e.g., 'products') or action-level ('products:add')
    if (user.permissions.includes(key)) return true;
    return user.permissions.some((p) => p.startsWith(key + ":"));
  };

  const canSee = (item) => {
    if (item.superOnly) return user?.role === "superAdmin" && !user.preview;
    return item.perm ? isVisible(item.perm) : true;
  };

  const showOrderBadge = user?.role === "superAdmin" && unreadOrderCount > 0;
  const orderBadgeText = unreadOrderCount > 99 ? "99+" : unreadOrderCount;

  const badgeStyle = {
    backgroundColor: "#a3ff12",
    color: "#10130f",
    fontSize: "10px",
    fontWeight: "bold",
    borderRadius: "9999px",
    minWidth: "18px",
    height: "18px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    padding: "0 4px",
    lineHeight: "1",
    boxShadow: "0 0 0 2px #10130f"
  };

  const toggleGroup = (id) => {
    // In the icon-only sidebar, clicking a group widens the sidebar and opens that group.
    if (!isExpanded) {
      setIsExpanded(true);
      setOpenGroup(id);
      return;
    }
    // Opening a group closes whichever one was open; clicking the open group closes it.
    setOpenGroup((current) => (current === id ? null : id));
  };

  const renderItem = (item) => {
    const Icon = item.icon;
    const badge = item.badge === "orders" && showOrderBadge;
    const content = (
      <>
        <Icon size={18} className="flex-shrink-0" />
        <span className="flex items-center justify-between w-full">
          <span>{item.label}</span>
          {badge && <span style={badgeStyle} className="animate-pulse">{orderBadgeText}</span>}
        </span>
      </>
    );
    if (item.external) {
      return (
        <a key={item.to} href={item.to} target="_blank" rel="noreferrer" className={`${linkClass(true, false)} pitbull-admin-subitem`}>
          {content}
        </a>
      );
    }
    return (
      <NavLink key={item.to} to={item.to} end={!!item.end} className={({ isActive }) => `${linkClass(true, isActive)} pitbull-admin-subitem`}>
        {content}
      </NavLink>
    );
  };

  return (
    <div className={`pitbull-admin-sidebar bg-white h-full shrink-0 shadow-md transition-all duration-300 ${isExpanded ? 'w-56' : 'w-14'} flex flex-col`}>
      <div className="p-3 flex-1 flex flex-col">
        {/* Header */}
        <div className="mb-4">
          {/* Logo Section */}
          <div className={`flex items-center mb-2 ${isExpanded ? 'justify-start' : 'justify-center'}`}>
            <img
              src={logo}
              alt="logo"
              className={`pitbull-admin-logo ${isExpanded ? '' : 'pitbull-admin-logo--compact'} object-contain`}
              style={{ display: "block" }}
            />
          </div>

          {/* Title and Toggle Section */}
          {isExpanded ? (
            <div className="flex items-center justify-between mb-2">
              <h2 className="text-xs font-bold text-gray-900 tracking-wide uppercase">
                {user?.role === "superAdmin" && !user.preview ? "Super Admin Panel" : "Admin Panel"}
              </h2>
              <button
                onClick={toggleSidebar}
                className="p-1.5 rounded hover:bg-gray-100"
                title="Collapse sidebar"
              >
                <ChevronLeft size={16} className="text-gray-500" />
              </button>
            </div>
          ) : (
            <div className="flex justify-center">
              <button
                onClick={toggleSidebar}
                className="p-1.5 rounded-lg hover:bg-gray-100 transition-colors"
                title="Expand sidebar"
              >
                <ChevronRight size={16} className="text-gray-600" />
              </button>
            </div>
          )}
        </div>

        {/* Navigation */}
        <nav className="space-y-1 flex-1">
          <NavLink
            to="/admin/"
            end
            className={({ isActive }) => linkClass(isExpanded, isActive)}
            title={!isExpanded ? "Dashboard" : undefined}
          >
            <Home size={20} className="flex-shrink-0" />
            {isExpanded && <span>Dashboard</span>}
          </NavLink>

          {GROUPS.map((group) => {
            const items = group.items.filter(canSee);
            if (!items.length) return null;
            const GroupIcon = group.icon;
            const open = isExpanded && openGroup === group.id;
            const groupActive = items.some((item) => isItemActive(item, location.pathname));
            const groupBadge = !open && group.id === "sales" && showOrderBadge && items.some((item) => item.badge === "orders");
            const panelId = `${idPrefix}-${group.id}`;
            return (
              <div key={group.id} className={`pitbull-admin-group ${open ? "is-open" : ""} ${groupActive ? "is-active" : ""}`}>
                <button
                  type="button"
                  className={`pitbull-admin-group-toggle flex items-center w-full rounded-lg text-sm font-medium transition-colors relative ${isExpanded ? "gap-3 px-4 py-2.5" : "justify-center px-2 py-3"}`}
                  aria-expanded={open}
                  aria-controls={isExpanded ? panelId : undefined}
                  title={!isExpanded ? group.label : undefined}
                  onClick={() => toggleGroup(group.id)}
                >
                  <span className="relative flex-shrink-0">
                    <GroupIcon size={20} />
                    {groupBadge && !isExpanded && (
                      <span style={{ ...badgeStyle, position: "absolute", top: "-8px", right: "-10px" }} className="animate-pulse">{orderBadgeText}</span>
                    )}
                  </span>
                  {isExpanded && (
                    <>
                      <span className="flex-1 text-left">{group.label}</span>
                      {groupBadge && <span style={badgeStyle} className="animate-pulse">{orderBadgeText}</span>}
                      <ChevronDown size={16} className="pitbull-admin-group-chevron flex-shrink-0" aria-hidden="true" />
                    </>
                  )}
                </button>
                {open && (
                  <div id={panelId} className="pitbull-admin-group-items">
                    {items.map(renderItem)}
                  </div>
                )}
              </div>
            );
          })}
        </nav>

        {/* Bottom section with logout */}
        <div className="pt-3 border-t border-gray-200 mt-4">
          <button
            type="button"
            className={`pitbull-admin-theme-toggle ${isExpanded ? "gap-3 px-4" : "justify-center px-2"}`}
            onClick={toggleTheme}
            aria-pressed={isLight}
            title={isLight ? "Switch to dark theme" : "Switch to light theme"}
          >
            {isLight ? <Moon size={18} className="flex-shrink-0" /> : <Sun size={18} className="flex-shrink-0" />}
            {isExpanded && (
              <>
                <span>{isLight ? "Dark theme" : "Light theme"}</span>
                <span className="pitbull-admin-theme-pill">{isLight ? "Light" : "Dark"}</span>
              </>
            )}
          </button>
          <button
            className={`flex items-center rounded-lg text-sm font-medium transition-colors text-gray-600 hover:bg-gray-50 hover:text-gray-900 w-full relative group ${isExpanded
              ? 'gap-3 px-4 py-2.5'
              : 'justify-center px-2 py-3'
              }`}
            onClick={handleLogout}
            title={!isExpanded ? "Logout" : ""}
          >
            <LogOut size={20} className="flex-shrink-0" />
            {isExpanded && <span>{user?.preview ? "Back to storefront" : "Logout"}</span>}
          </button>
        </div>
      </div>
    </div>
  );
};

export default SideNavbar;
