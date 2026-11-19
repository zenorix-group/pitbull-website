import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Check, Edit3, LogOut, MapPin, Plus } from "lucide-react";
import Modal from "../../components/Modal";
import EditProfile from "./components/EditProfile";
import Address from "./components/Address";
import { getAddresses } from "../../redux/actions/user/addressActions";
import { getOrders } from "../../redux/actions/user/userOrderActions";
import { getWishlist } from "../../redux/actions/user/wishlistActions";
import { logout } from "../../redux/actions/userActions";
import "./profile-page.css";

const accountTabs = [
  ["Profile", "/dashboard/profile"],
  ["My orders", "/my-orders"],
  ["Wishlist", "/wishlist"],
  ["Addresses", "/dashboard/addresses"],
  ["Rewards", "/dashboard/rewards"],
  ["Account settings", "/dashboard/profile"],
];

const formatDate = (value) => {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return date.toLocaleDateString("en-US", { month: "long", year: "numeric" });
};

const ProfilePage = () => {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const { user } = useSelector((state) => state.user);
  const { addresses: savedAddresses } = useSelector((state) => state.address || {});
  const { wishlist = [] } = useSelector((state) => state.wishlist || {});
  const { userOrders: loadedOrders, totalAvailableOrders } = useSelector((state) => state.userOrders || {});
  const addresses = Array.isArray(savedAddresses) ? savedAddresses : [];
  const userOrders = Array.isArray(loadedOrders) ? loadedOrders : [];
  const [showEditProfile, setShowEditProfile] = useState(false);
  const [showAddressModal, setShowAddressModal] = useState(false);

  useEffect(() => {
    dispatch(getAddresses());
    dispatch(getOrders("limit=1"));
    dispatch(getWishlist());
  }, [dispatch]);

  const name = useMemo(
    () => [user?.firstName, user?.lastName].filter(Boolean).join(" ") || "Your name",
    [user]
  );
  const orderCount = totalAvailableOrders ?? userOrders.length ?? 0;
  const primaryAddress = addresses[0];
  const addressLine = primaryAddress
    ? [primaryAddress.address, primaryAddress.city, primaryAddress.regionState, primaryAddress.pinCode].filter(Boolean).join(", ")
    : "No saved address yet";

  const handleSignOut = async () => {
    await dispatch(logout());
    navigate("/");
  };

  return (
    <main className="profile-page">
      {showEditProfile && <Modal tab={<EditProfile closeToggle={() => setShowEditProfile(false)} />} />}
      {showAddressModal && <Modal tab={<Address closeToggle={() => setShowAddressModal(false)} />} />}

      <section className="profile-shell">
        <div className="profile-breadcrumb">Home <span>/</span> My profile</div>
        <div className="profile-heading-row">
          <div><p className="profile-eyebrow">Account</p><h1>My profile</h1></div>
          <span className="profile-order-pill">{orderCount} orders</span>
        </div>

        <nav className="profile-tabs" aria-label="Account navigation">
          {accountTabs.map(([label, href], index) => <Link key={label} className={index === 0 ? "is-active" : ""} to={href}>{label}</Link>)}
        </nav>

        <div className="profile-layout">
          <div className="profile-main-column">
            <section className="profile-panel profile-personal-panel">
              <div className="profile-panel-heading">
                <h2>Personal Information</h2>
                <button className="profile-lime-button" type="button" onClick={() => setShowEditProfile(true)}><Edit3 size={15} /> Edit profile</button>
              </div>
              <div className="profile-info-grid">
                <div className="profile-info-cell"><span>Full name</span><strong>{name}</strong></div>
                <div className="profile-info-cell"><span>Phone number</span><strong>{user?.phoneNumber || "Not added"}</strong></div>
              </div>
            </section>

            <section className="profile-panel">
              <h2>Email Address</h2>
              <div className="profile-wide-row">
                <div><span>Primary email</span><strong>{user?.email || "Not added"}</strong>{user?.isEmailVerified && <em><Check size={12} /> Verified</em>}</div>
                <button type="button" onClick={() => setShowEditProfile(true)}>Change email</button>
              </div>
            </section>

            <section className="profile-panel">
              <h2>Password &amp; Security</h2>
              <div className="profile-wide-row">
                <div><span>Current password</span><strong className="profile-password">••••••••••••</strong></div>
                <button type="button" onClick={() => setShowEditProfile(true)}>Change password</button>
              </div>
            </section>

            <section className="profile-panel profile-address-panel">
              <div className="profile-panel-heading">
                <h2>Saved Addresses</h2>
                <button className="profile-outline-button" type="button" onClick={() => setShowAddressModal(true)}><Plus size={15} /> Add new</button>
              </div>
              {primaryAddress ? (
                <div className="profile-address-card">
                  <div className="profile-address-name"><strong>Home</strong><span>Default</span></div>
                  <p>{primaryAddress.firstName} {primaryAddress.lastName}</p><p>{addressLine}</p>{primaryAddress.country && <p>{primaryAddress.country}</p>}
                  <div className="profile-address-actions"><Link to="/dashboard/addresses">Edit</Link><Link to="/dashboard/addresses">Delete</Link></div>
                </div>
              ) : <div className="profile-empty-address"><MapPin size={18} /> Add your first delivery address</div>}
            </section>
          </div>

          <aside className="profile-side-column">
            <section className="profile-panel profile-overview-panel">
              <h2>Account Overview</h2>
              <div className="profile-overview-list"><div><span>Account since</span><strong>{formatDate(user?.createdAt)}</strong></div><div><span>Total orders</span><strong>{orderCount}</strong></div><div><span>Wishlist items</span><strong>{wishlist.length}</strong></div></div>
            </section>
            <nav className="profile-quick-links" aria-label="Account shortcuts"><Link to="/my-orders">My orders <ArrowRight size={20} /></Link><Link to="/wishlist">Wishlist <ArrowRight size={20} /></Link><Link to="/dashboard/addresses">Saved addresses <ArrowRight size={20} /></Link></nav>
            <button className="profile-signout" type="button" onClick={handleSignOut}><LogOut size={15} /> Sign out</button>
          </aside>
        </div>
      </section>
    </main>
  );
};

export default ProfilePage;
