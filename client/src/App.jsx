import Preloader from "./components/Preloader";
import { useForcedOwnChrome } from "./lib/ownChrome";
import React, { lazy, Suspense, useEffect, useLayoutEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, Link, useMatch, useLocation, useNavigationType } from "react-router-dom";
import { StorefrontHead } from "@/components/StorefrontHead";
import StorefrontAnalytics from "@/components/StorefrontAnalytics";

import { useSelector, useDispatch } from "react-redux";
import { Toaster } from "react-hot-toast";

// Redux
import { getUserDataFirst, logout } from "./redux/actions/userActions";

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
import { MotionProvider, RouteTransition, ScrollReveal } from "./components/motion/StorefrontMotion";

const Login = lazy(() => import("./page/auth/Login"));
const ForgetPassword = lazy(() => import("./page/auth/ForgetPassword"));
const Dashboard = import.meta.env.DEV ? lazy(() => import("./page/Dashboard")) : null;
const Cart = lazy(() => import("./page/user/PitbullCart"));
const Checkout = lazy(() => import("./page/user/Checkout"));
const WishList = lazy(() => import("./page/user/profileDashboard/pages/wishlist"));
const TrackOrderPublic = lazy(() => import("./page/public/TrackOrder"));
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
const AdminRoutes = lazy(() => import("./BackOfficeRoutes").then(module => ({ default: module.AdminRoutes })));
const ManagerRoutes = lazy(() => import("./BackOfficeRoutes").then(module => ({ default: module.ManagerRoutes })));

function StorefrontOnly({ children }) {
  const admin = useMatch("/admin/*");
  const manager = useMatch("/manager/*");
  return admin || manager ? null : children;
}

// Storefront pages always get the storefront navbar and footer, whoever is
// signed in. The back office keeps its own chrome: StorefrontOnly already
// leaves these out on /admin/* and /manager/*.
function useOwnChrome() {
  const homeMatch = useMatch("/");
  const storefrontMatch = useMatch("/storefront");
  const aboutMatch = useMatch("/about-us");
  const shopMatch = useMatch("/collections/*");
  const productMatch = useMatch("/product/*");
  const contactMatch = useMatch("/contact-us");
  const trackMatch = useMatch("/track-order/*");
  const supportMatch = ["/admin/login", "/faqs", "/search", "/return-policy", "/cart", "/wishlist", "/checkout", "/order-confirmation", "/terms-conditions", "/privacy-cookies", "/shipping-delivery", "/size-guide", "/technology-safety", "/withdrawal-form", "/corporate-bulk"].map((path) => useMatch(path)).some(Boolean);
  const forcedOwn = useForcedOwnChrome();
  return Boolean(forcedOwn || homeMatch || storefrontMatch || aboutMatch || shopMatch || productMatch || contactMatch || trackMatch || supportMatch);
}

function InnerNavFooter({ user }) {
  // The home and About Us pages draw their own header and footer (PITBULL design).
  return useOwnChrome() ? null : <Navbar usercheck={Boolean(user)} />;
}

function InnerFooter() {
  return useOwnChrome() ? null : <Footer />;
}

const info = (name) => lazy(() => import("./page/user/others/InfoPages").then((m) => ({ default: m[name] })));
const Terms = info("Terms"), Privacy = info("Privacy"), Shipping = info("Shipping"), SizeGuide = info("SizeGuide"), Technology = info("Technology"), WithdrawalForm = info("WithdrawalForm");
const CorporateBulk = lazy(() => import("./page/user/others/CorporateBulk"));
const Search = lazy(() => import("./page/user/others/Search"));
const NotFound = lazy(() => import("./page/user/others/NotFound"));

// A new page opens at the top; back/forward and #anchors keep the browser's own behaviour.
function ScrollToTop() {
  const { pathname, hash } = useLocation();
  const navigationType = useNavigationType();
  useLayoutEffect(() => {
    if (navigationType === "POP" || hash) return;
    window.scrollTo(0, 0);
  }, [pathname, hash, navigationType]);
  return null;
}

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

  // The store is guest-only: end any customer session left from before.
  useEffect(() => {
    if (user?.role === "user") dispatch(logout());
  }, [dispatch, user]);

  return (
    <>
      <Toaster position="top-center" />

      <MotionProvider>
      <BrowserRouter>
        <ScrollToTop />
        <StorefrontHead />
        <StorefrontOnly>
          <StorefrontAnalytics storefront={!user || user.role === "user"} />
          <InnerNavFooter user={user} />
          <NewsletterModal />
          <ScrollReveal />
        </StorefrontOnly>

        <RouteTransition>
        <Suspense fallback={<Preloader />}>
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
          <Route path="/search" element={<Search />} />
          <Route path="/terms-conditions" element={<Terms />} />
          <Route path="/privacy-cookies" element={<Privacy />} />
          <Route path="/shipping-delivery" element={<Shipping />} />
          <Route path="/size-guide" element={<SizeGuide />} />
          <Route path="/technology-safety" element={<Technology />} />
          <Route path="/withdrawal-form" element={<WithdrawalForm />} />
          <Route path="/corporate-bulk" element={<CorporateBulk />} />
          {import.meta.env.DEV && <Route path="/collection" element={<Collectionsold />} />}
          <Route path="/collections/:categorySlug?" element={<Collections />} />
          {/* <Route path="/productnew" element={<SingleProduct2 />} /> */}
          {/* /product without an id renders the sample product in development only. */}
          <Route path="/product" element={import.meta.env.DEV ? <SingleProduct /> : <NotFound />} />
          {import.meta.env.DEV && <Route path="/home" element={<Dashboard />} />}
          <Route path="/track-order/:id?" element={<TrackOrderPublic />} />

          {/* Auth Pages */}

          <Route path="login" element={<Navigate to="/admin/login" replace />} />
          <Route path="/admin/login" element={<Login admin />} />
          <Route path="register" element={<Navigate to="/" replace />} />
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

          {/* No customer accounts: old account links lead to order tracking. */}
          <Route path="/my-orders/*" element={<Navigate to="/track-order" replace />} />
          <Route path="/dashboard/*" element={<Navigate to="/track-order" replace />} />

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
