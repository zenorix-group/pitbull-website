import React, { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, useMatch, useLocation } from "react-router-dom";
import { StorefrontHead } from "@/components/StorefrontHead";
import StorefrontAnalytics from "@/components/StorefrontAnalytics";

import { useSelector, useDispatch } from "react-redux";
import { Toaster } from "react-hot-toast";

// Redux
import { getUserDataFirst } from "./redux/actions/userActions";

// General
// import Home from "./page/public/Home";
// import Contact from "./page/public/Contact";
// import About from "./page/public/About";
// import Error404 from "./page/public/Error404";

// Components
import Navbar from "./components/SiteNavbar";
// import CategorySection from "./components/CategoryBar";
import Footer from "./components/Footer";

// Auth
// ...existing code...

// User

// Admin

import Home2 from "./page/user/others/Home2";
import NewsletterModal from "./components/NewsletterModal";
import FirstOrderPromo from "./components/FirstOrderPromo";
import { MotionProvider, RouteTransition, ScrollReveal } from "./components/motion/StorefrontMotion";

const Login = lazy(() => import("./page/auth/Login"));
const Register = lazy(() => import("./page/auth/Register"));
const ForgetPassword = lazy(() => import("./page/auth/ForgetPassword"));
const Dashboard = lazy(() => import("./page/Dashboard"));
const Cart = lazy(() => import("./page/user/PitbullCart"));
const Checkout = lazy(() => import("./page/user/Checkout"));
const ProfilePage = lazy(() => import("./page/user/ProfilePage"));
const ProfileDashboard = lazy(() => import("./page/user/profileDashboard"));
const Dash = lazy(() => import("./page/user/profileDashboard/pages/Dash"));
const Wallet = lazy(() => import("./page/user/profileDashboard/pages/wallet"));
const Addresses = lazy(() => import("./page/user/profileDashboard/pages/addresses"));
const TrackOrder = lazy(() => import("./page/user/profileDashboard/pages/trackOrder"));
const WishList = lazy(() => import("./page/user/profileDashboard/pages/wishlist"));
const BuyNow = lazy(() => import("./page/user/buyNow"));
const TrackOrderPublic = lazy(() => import("./page/public/TrackOrder"));
const Rewards = lazy(() => import("./page/user/Rewards"));
const RecoverCart = lazy(() => import("./page/user/RecoverCart"));
const OrderConfirmation = lazy(() => import("./page/user/components/OrderConfirmation"));
const About = lazy(() => import("./page/user/others/About"));
const Collectionsold = lazy(() => import("./page/user/others/Collectionsold"));
const Collections = lazy(() => import("./page/user/others/Collection"));
const Contact = lazy(() => import("./page/user/others/Contact"));
const SingleProduct = lazy(() => import("./page/user/others/PitbullProduct"));
const LoginDemo = lazy(() => import("./page/user/others/LoginDemo"));
const ReturnPolicy = lazy(() => import("./page/user/others/ReturnPolicy"));
const StoreFaqs = lazy(() => import("./page/user/others/StoreFaqs"));
const ManagerSignup = lazy(() => import("./page/manager/ManagerSignup"));
const OldRegister = lazy(() => import("./page/auth/OldRegister"));
const ProductPageDesign = lazy(() => import("./page/ProductPageDesign"));
const OrderHistory = lazy(() => import("./page/user/orders/OrderPages").then(module => ({ default: module.MyOrders })));
const OrderDetail = lazy(() => import("./page/user/orders/OrderPages").then(module => ({ default: module.MyOrderDetails })));
const AdminRoutes = lazy(() => import("./BackOfficeRoutes").then(module => ({ default: module.AdminRoutes })));
const ManagerRoutes = lazy(() => import("./BackOfficeRoutes").then(module => ({ default: module.ManagerRoutes })));

function StorefrontOnly({ children }) {
  const admin = useMatch("/admin/*");
  const manager = useMatch("/manager/*");
  return admin || manager ? null : children;
}

function App() {
  const { user } = useSelector((state) => state.user);
  const dispatch = useDispatch();

  useEffect(() => {
    // Only attempt to fetch user data if we have a token stored
    const token = localStorage.getItem("token");
    if (!user && token) {
      dispatch(getUserDataFirst());
    }
  }, [dispatch, user]);

  const ProtectedRoute = ({ element }) => {
    const { user } = useSelector((state) => state.user);

    return user ? element : <Navigate to="/login" />;
  };

  // Small components that conditionally render Navbar/Footer
  // depending on the current location (we hide them for the root coming-soon page)
  function InnerNavFooter({ user }) {
    const location = useLocation();
    const isDedicatedStorefront = location.pathname === "/storefront";

    // Keep the back office chrome separate, but show the storefront navigation
    // when an admin previews the dedicated storefront route.
    return user
      ? ((user.role === "user" || isDedicatedStorefront) && <Navbar usercheck={true} />)
      : <Navbar usercheck={false} />;
  }

  // Same rule as the navbar: an admin previewing /storefront sees the full storefront, footer included.
  function InnerFooter({ user }) {
    const location = useLocation();
    const isDedicatedStorefront = location.pathname === "/storefront";
    return user ? ((user.role === "user" || isDedicatedStorefront) && <Footer />) : <Footer />;
  }

  return (
    <>
      <Toaster position="top-center" />

      <MotionProvider>
      <BrowserRouter>
        <StorefrontHead />
        <StorefrontOnly>
          <StorefrontAnalytics storefront={!user || user.role === "user"} />
          <InnerNavFooter user={user} />
          <NewsletterModal />
          <FirstOrderPromo />
          <ScrollReveal />
        </StorefrontOnly>

        <RouteTransition>
        <Suspense fallback={<main role="status" className="min-h-48 p-8 text-center">Loading page…</main>}>
        <Routes>
            <Route
              path="/"
              element={
                user ? (
                  user.role === "admin" ? (
                    <Navigate to="/admin/" />
                  ) : user.role === "superAdmin" ? (
                      // Super-admins should land on the admin panel (full access)
                      <Navigate to="/admin/" />
                  ) : (
                    // Authenticated regular users see the main site
                    <Home2 />
                  )
                ) : (
                  // Unauthenticated visitors see the public Home
                  <Home2 />
                )
              }
            />
            {/* Dedicated storefront home that remains accessible while an admin
                session is active; the root route intentionally redirects admins
                to their panel. */}
            <Route path="/storefront" element={<Home2 />} />

          <Route path="/manager-signup" element={<ManagerSignup />} />
          <Route path="/design-demo" element={<ProductPageDesign />} />
          <Route path="/login-demo" element={<LoginDemo />} />
          <Route path="/about-us" element={<About />} />
          <Route path="/contact-us" element={<Contact />} />
          <Route path="/return-policy" element={<ReturnPolicy />} />
          <Route path="/faqs" element={<StoreFaqs />} />
          <Route path="/collection" element={<Collectionsold />} />
          <Route path="/collections" element={<Collections />} />
          {/* <Route path="/productnew" element={<SingleProduct2 />} /> */}
          <Route path="/product" element={<SingleProduct />} />
          <Route path="/home" element={<Dashboard />} />
          <Route path="/track-order/:id?" element={<TrackOrderPublic />} />

          {/* Auth Pages */}

          <Route path="login" element={<Login />} />
          <Route path="/admin/login" element={<Login admin />} />
          <Route path="register" element={<Register />} />
          <Route path="old-register" element={<OldRegister />} />
// ...existing code...
          <Route path="forgot-password" element={<ForgetPassword />} />
          {/* <Route path="/admin/managers/:id" element={<AllManagerOrders />} /> */}

          {/* General Pages */}
          {/* <Route path="contact" element={<Contact />} /> */}
          {/* <Route path="about" element={<About />} /> */}

          {/* User Routes */}
          <Route path="/product/:id" element={<SingleProduct />} />
          {/* <Route path="/product/:id" element={<ProductDetails/>} /> */}

          {/* <Route path="/cart" element={<ProtectedRoute element={<Cart />} />} /> */}
          <Route path="/cart" element={<Cart />} />
          <Route path="/recover-cart" element={<RecoverCart />} />

          <Route path="/checkout" element={<Checkout />} />

          <Route
            path="/order-confirmation"
            element={<OrderConfirmation />}
          />

          <Route path="/buy-now" element={<BuyNow />} />
          <Route path="/my-orders" element={<OrderHistory />} />
          <Route path="/my-orders/:id" element={<OrderDetail />} />
          <Route path="/dashboard/order-history" element={<OrderHistory />} />
          <Route path="/dashboard/order-history/detail/:id" element={<OrderDetail />} />

          <Route
            path="/dashboard"
            element={<ProtectedRoute element={<ProfileDashboard />} />}
          >
            <Route index element={<Dash />} />
            <Route path="profile" element={<ProfilePage />} />
            <Route path="wallet" element={<Wallet />} />
            <Route path="rewards" element={<Rewards />} />
            <Route path="addresses" element={<Addresses />} />
            <Route path="track-order" element={<TrackOrder />} />
            <Route path="wishlist" element={<WishList />} />
            {/* <Route path="find-coupons" element={<FindCoupons />} /> */}
            {/* <Route path="settings" element={<SettingsPage />} /> */}
          </Route>

          {/* Public wishlist route for guests */}
          <Route path="/wishlist" element={<WishList />} />

          {/* Admin & Manager Routes */}
          {/*
            Register admin and manager routes explicitly.
            - Admin routes are available to users with role 'admin' or 'superAdmin'.
            - Manager routes are available to users with role 'superAdmin'.
            This ensures a superAdmin can be redirected to /manager/ and the
            ManagerRoutes are mounted (previous ternary prevented that).
          */}
          {/* Mount admin and manager routes unconditionally so they're present
              while user data is loading. Individual dashboard components
              still perform their own auth checks and redirect when needed. */}
          <Route path="/admin/*" element={<AdminRoutes />} />
          <Route path="/manager/*" element={<ManagerRoutes />} />

          <Route path="*" element={
            <main className="pd-page pd-state">
              <h1>Page not found</h1>
              <Link to="/collections">Browse the shop</Link>
            </main>
          } />
        </Routes>
        </Suspense>
        </RouteTransition>
        <StorefrontOnly><InnerFooter user={user} /></StorefrontOnly>
      </BrowserRouter>
      </MotionProvider>
    </>
  );
}

export default App;
