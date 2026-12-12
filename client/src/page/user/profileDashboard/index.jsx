import React, { useEffect } from "react";
import { Link, NavLink, Outlet, useLocation } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { getOrders } from "../../../redux/actions/user/userOrderActions";
import "../profile-page.css";

const titles = {
  "/dashboard/profile": "My profile",
  "/dashboard/addresses": "Addresses",
  "/dashboard/rewards": "Rewards",
};

const tabClass = ({ isActive }) => (isActive ? "is-active" : "");

// Shared header and tabs for the signed-in account pages; matches My orders.
const ProfileDashboard = () => {
  const dispatch = useDispatch();
  const { pathname } = useLocation();
  const { totalAvailableOrders } = useSelector((state) => state.userOrders || {});
  const title = titles[pathname.replace(/\/$/, "")] || "My account";
  const orderCount = totalAvailableOrders || 0;

  useEffect(() => {
    dispatch(getOrders("limit=1"));
  }, [dispatch]);

  return (
    <main className="profile-page">
      <section className="profile-shell">
        <nav className="profile-breadcrumb" aria-label="Breadcrumb"><Link to="/">Home</Link><span>/</span>{title}</nav>
        <header className="profile-heading-row">
          <div><p className="profile-eyebrow">Account</p><h1>{title}</h1></div>
          <span className="profile-order-pill">{orderCount} {orderCount === 1 ? "order" : "orders"}</span>
        </header>
        <nav className="profile-tabs" aria-label="Account navigation">
          <NavLink className={tabClass} to="/dashboard/profile">Profile</NavLink>
          <NavLink className={tabClass} to="/my-orders">My orders</NavLink>
          <NavLink className={tabClass} to="/wishlist">Wishlist</NavLink>
          <NavLink className={tabClass} to="/dashboard/addresses">Addresses</NavLink>
          <NavLink className={tabClass} to="/dashboard/rewards">Rewards</NavLink>
        </nav>
        <Outlet />
      </section>
    </main>
  );
};

export default ProfileDashboard;
