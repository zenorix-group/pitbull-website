import { lazy, Suspense, useState } from "react";
import Preloader from "./components/Preloader";
import { Navigate, Route, Routes } from "react-router-dom";
import { Provider, useSelector } from "react-redux";
import { createAppStore } from "./redux/store";
import "./page/admin/admin-theme.css";
import Reports from "./page/admin/pages/reports/Reports";
import AdminDash from "./page/admin/Dashboard";
import ManagerDash from "./page/manager/Dashboard";
import Banner from "./page/admin/pages/banner/Banner";
import FAQs from "./page/admin/pages/content/FAQs";
import Announcement from "./page/admin/pages/content/Announcement";
import Payments from "./page/admin/pages/payments/Payments";
import CreatePayment from "./page/admin/pages/payments/CreatePayment";
import Settings from "./page/admin/pages/Settings";
import HomepageManager from "./page/admin/pages/HomepageManager";
import Markets from "./page/admin/pages/Markets";
import RewardSettings from "./page/admin/pages/RewardSettings";
import CartRecoverySettings from "./page/admin/pages/CartRecoverySettings";
import Help from "./page/admin/pages/Help";
import StoreEnquiries from "./page/admin/pages/enquiries/StoreEnquiries";
import ManageAdmins from "./page/admin/pages/admins/ManageAdmins";
import Customers from "./page/admin/pages/customer/Customers";
import CreateAdmin from "./page/admin/pages/admins/CreateAdmin";
import Products from "./page/admin/pages/products/Products";
import AddProducts from "./page/admin/pages/products/AddProducts";
import EditProduct from "./page/admin/pages/products/EditProduct";
import Categories from "./page/admin/pages/categories/Categories";
import CreateCategory from "./page/admin/pages/categories/CreateCategory";
import EditCategory from "./page/admin/pages/categories/EditCategory";
import Orders from "./page/admin/pages/Order/Orders";
import OrderDetails from "./page/admin/pages/Order/OrderDetails";
import ReturnRequests from "./page/admin/pages/Order/ReturnRequests";
import CreateManualOrder from "./page/admin/pages/Order/CreateManualOrder";
import PendingOrders from "./page/admin/pages/Order/PendingOrders";
import Coupon from "./page/admin/pages/coupon/Coupon";
import CreateCoupon from "./page/admin/pages/coupon/CreateCoupon";
import EditCoupon from "./page/admin/pages/coupon/EditCoupon";
import ManagerHome from "./page/manager/pages/ManagerHome";
import Enquiries from "./page/admin/pages/products/Enquiries";
import EditStock from "./page/admin/pages/products/EditStock";
import ManagerOrders from "./page/admin/pages/Order/ManagerOrders";
import Managers from "./page/admin/pages/managers/Managers";
import AllManagerOrders from "./page/admin/pages/Order/AllManagerOrders";

const AdminHome = lazy(() => import("./page/admin/pages/AdminHome"));

export function AdminRoutes() {
  const staff = useSelector((state) => ["admin", "superAdmin"].includes(state.user.user?.role));
  if (import.meta.env.DEV && import.meta.env.VITE_DEMO_MODE === "true" && !staff) {
    return <AdminPreview />;
  }
  return <AdminPages />;
}

function AdminPreview() {
  const [store] = useState(() => createAppStore({
    user: {
      loading: false,
      error: null,
      user: { _id: "demo-admin", firstName: "Demo", lastName: "Admin", role: "superAdmin", preview: true },
    },
  }));
  return <Provider store={store}><AdminPages /></Provider>;
}

function AdminPages() {
  const canManageStaff = useSelector((state) => state.user.user?.role === "superAdmin" && !state.user.user?.preview);
  return (
    <Routes>
      <Route path="/" element={<AdminDash />}>
        <Route index element={<Suspense fallback={<Preloader compact label="Loading dashboard" />}><AdminHome /></Suspense>} />
        <Route path="products" element={<Products />} />
        <Route path="products/add" element={<AddProducts />} />
        <Route path="products/edit/:id" element={<EditProduct />} />

        <Route path="categories" element={<Categories />} />
        <Route path="categories/create" element={<CreateCategory />} />
        <Route path="categories/edit/:id" element={<EditCategory />} />

        <Route path="orders" element={<Orders />} />
        <Route path="orders/pending" element={<PendingOrders />} />
        <Route path="order/create" element={<CreateManualOrder />} />
        <Route path="order/:id" element={<OrderDetails />} />
        <Route path="orders/return-requests" element={<ReturnRequests />} />
        <Route
          path="orders/return-requests/detail/:id"
          element={<OrderDetails />}
        />

        <Route path="manageAdmins" element={canManageStaff ? <ManageAdmins /> : <Navigate to="/admin/" replace />} />
        <Route path="manageAdmins/create" element={canManageStaff ? <CreateAdmin /> : <Navigate to="/admin/" replace />} />

        <Route path="coupon" element={<Coupon />} />
        <Route path="coupon/create" element={<CreateCoupon />} />
        <Route path="coupon/edit/:id" element={<EditCoupon />} />

        <Route path="banner" element={<Banner />} />
  <Route path="faqs" element={<FAQs />} />
  <Route path="announcement" element={<Announcement />} />
  <Route path="payments" element={<Payments />} />
  <Route path="payments/create" element={<CreatePayment />} />
        <Route path="customers" element={<Customers />} />
        <Route path="enquiries" element={<StoreEnquiries />} />
        <Route path="reports" element={<Reports />} />

        <Route path="managers" element={<Managers />} />
        <Route path="managers/:id" element={<AllManagerOrders />} />

        <Route path="settings" element={<Settings />} />
        <Route path="settings/markets" element={<Markets />} />
        <Route path="settings/rewards" element={<RewardSettings />} />
        <Route path="settings/cart-recovery" element={<CartRecoverySettings />} />
        <Route path="homepage" element={<HomepageManager />} />
        <Route path="help" element={<Help />} />
        {/* <Route path="*" element={<Error404 />} /> */}
      </Route>
    </Routes>
  );
}

export function ManagerRoutes() {
  return (
    <Routes>
      <Route path="/" element={<ManagerDash />}>
        <Route index element={<ManagerHome />} />
        <Route path="enquiries" element={<Enquiries />} />
        <Route path="enquiries/edit/:id/:name/:value" element={<EditStock />} />
        <Route path="help" element={<Help />} />
        <Route path="orders" element={<ManagerOrders />} />
        <Route path="orders/detail/:id" element={<OrderDetails />} />
      </Route>
    </Routes>
  );
}
