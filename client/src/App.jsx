import React, { lazy, Suspense, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, useMatch, useLocation } from "react-router-dom";
import { StorefrontHead } from "@/components/StorefrontHead";
import StorefrontAnalytics from "@/components/StorefrontAnalytics";

import { useSelector, useDispatch } from "react-redux";
import { Toaster } from "react-hot-toast";

// Redux
import { getUserDataFirst } from "./redux/actions/userActions";
import { useSessionPending } from "./Common/session";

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

// User

// Admin

import Home2 from "./page/user/others/Home2";
import NewsletterModal from "./components/NewsletterModal";
import FirstOrderPromo from "./components/FirstOrderPromo";
import { MotionProvider, RouteTransition, ScrollReveal } from "./components/motion/StorefrontMotion";

const Login = lazy(() => import("./page/auth/Login"));
const Register = lazy(() => import("./page/auth/Register"));
const ForgetPassword = lazy(() => import("./page/auth/ForgetPassword"));
const Dashboard = import.meta.env.DEV ? lazy(() => import("./page/Dashboard")) : null;
const Cart = lazy(() => import("./page/user/PitbullCart"));
const Checkout = lazy(() => import("./page/user/Checkout"));
const ProfilePage = lazy(() => import("./page/user/ProfilePage"));
const ProfileDashboard = lazy(() => import("./page/user/profileDashboard"));
const Dash = lazy(() => import("./page/user/profileDashboard/pages/Dash"));
const Wallet = lazy(() => import("./page/user/profileDashboard/pages/wallet"));
const Addresses = lazy(() => import("./page/user/profileDashboard/pages/addresses"));
const TrackOrder = lazy(() => import("./page/user/profileDashboard/pages/trackOrder"));
const WishList = lazy(() => import("./page/user/profileDashboard/pages/wishlist"));
const TrackOrderPublic = lazy(() => import("./page/public/TrackOrder"));
const Rewards = lazy(() => import("./page/user/Rewards"));
const RecoverCart = lazy(() => import("./page/user/RecoverCart"));
const OrderConfirmation = lazy(() => import("./page/user/components/OrderConfirmation"));
const About = lazy(() => import("./page/user/others/About"));
const Collectionsold = import.meta.env.DEV ? lazy(() => import("./page/user/others/Collectionsold")) : null;
const Collections = lazy(() => import("./page/user/others/Collection"));
const Contact = lazy(() => import("./page/user/others/Contact"));
const SingleProduct = lazy(() => import("./page/user/others/PitbullProduct"));
const LoginDemo = import.meta.env.DEV ? lazy(() => import("./page/user/others/LoginDemo")) : null;
const ReturnPolicy = lazy(() => import("./page/user/others/ReturnPolicy"));
const StoreFaqs = lazy(() => import("./page/user/others/StoreFaqs"));
const OldRegister = import.meta.env.DEV ? lazy(() => import("./page/auth/OldRegister")) : null;
const ProductPageDesign = import.meta.env.DEV ? lazy(() => import("./page/ProductPageDesign")) : null;
const OrderHistory = lazy(() => import("./page/user/orders/OrderPages").then(module => ({ default: module.MyOrders })));
const OrderDetail = lazy(() => import("./page/user/orders/OrderPages").then(module => ({ default: module.MyOrderDetails })));
const AdminRoutes = lazy(() => import("./BackOfficeRoutes").then(module => ({ default: module.AdminRoutes })));
const ManagerRoutes = lazy(() => import("./BackOfficeRoutes").then(module => ({ default: module.ManagerRoutes })));

function StorefrontOnly({ children }) {
  const admin = useMatch("/admin/*");
  const manager = useMatch("/manager/*");
  return admin || manager ? null : children;
}

// Waits for the session restore before deciding: a refresh on /dashboard/* must
// not bounce a signed-in visitor to the login page while /user/ is in flight.
function ProtectedRoute({ element }) {
  const user = useSelector((state) => state.user.user);
  const sessionPending = useSessionPending();
  const location = useLocation();

  if (user) return element;
  if (sessionPending) {
    return <main role="status" className="min-h-48 p-8 text-center">Checking your session…</main>;
  }
  const redirect = `${location.pathname}${location.search}`;
  return <Navigate to={`/login?${new URLSearchParams({ redirect })}`} replace />;
}

// Small components that conditionally render Navbar/Footer
// depending on the current location.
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

const NotFound = () => (
  <main className="pd-page pd-state">
    <h1>Page not found</h1>
    <Link to="/collections">Browse the shop</Link>
  </main>
);

function App() {
  const { user } = useSelector((state) => state.user);
  const dispatch = useDispatch();

  useEffect(() => {
    // Only attempt to fetch user data if we have a session flag stored
    const token = localStorage.getItem("token");
    if (!user && token) {
      dispatch(getUserDataFirst());
    }
  }, [dispatch, user]);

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

          {/* Design previews and demos are development-only. */}
          {import.meta.env.DEV && <Route path="/design-demo" element={<ProductPageDesign />} />}
          {import.meta.env.DEV && <Route path="/login-demo" element={<LoginDemo />} />}
          <Route path="/about-us" element={<About />} />
          <Route path="/contact-us" element={<Contact />} />
          <Route path="/return-policy" element={<ReturnPolicy />} />
          <Route path="/faqs" element={<StoreFaqs />} />
          {import.meta.env.DEV && <Route path="/collection" element={<Collectionsold />} />}
          <Route path="/collections" element={<Collections />} />
          {/* <Route path="/productnew" element={<SingleProduct2 />} /> */}
          {/* /product without an id renders the sample product in development only. */}
          <Route path="/product" element={import.meta.env.DEV ? <SingleProduct /> : <NotFound />} />
          {import.meta.env.DEV && <Route path="/home" element={<Dashboard />} />}
          <Route path="/track-order/:id?" element={<TrackOrderPublic />} />

          {/* Auth Pages */}

          <Route path="login" element={<Login />} />
          <Route path="/admin/login" element={<Login admin />} />
          <Route path="register" element={<Register />} />
          {import.meta.env.DEV && <Route path="old-register" element={<OldRegister />} />}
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

          <Route path="*" element={<NotFound />} />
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
