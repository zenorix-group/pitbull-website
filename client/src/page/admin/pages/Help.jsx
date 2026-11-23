import React from "react";
import { Link, useLocation } from "react-router-dom";
import { useSelector } from "react-redux";

const adminTopics = [
  ["products", "/admin/products", "Catalog and stock", "Create categories, then create or import products. Check the SKU, price, images, size variants and stock before publishing. Download the import template from Products and check the import report for rows that need correction."],
  ["orders", "/admin/orders", "Orders and returns", "Check payment status before dispatch. Update the order at each delivery step. For India Shiprocket orders, book the shipment in Shiprocket and link the AWB in Order Details. Open Return Requests from Orders to review customer requests."],
  ["orders", "/admin/orders/pending", "Captured payment exceptions", "Check the gateway payment reference and resolve the issue shown in Non-Completed before using Confirm to retry order creation."],
  ["enquiries", "/admin/enquiries", "Store enquiries", "Review product, bulk order and distributor requests. Update the status as you follow up and record internal notes."],
  ["reports", "/admin/reports", "Reports", "Choose a date range for sales and customer activity. Review the inventory report for low stock and download reports using Export."],
  ["coupons", "/admin/coupon", "Voucher codes and flash sales", "Set start and end dates, usage limits and the eligible order amount. Check the dates and discount in a test checkout before promoting the offer."],
  ["banners", "/admin/banner", "Homepage banners", "Upload images to a named slot, then confirm the result on the storefront. Clear the images to remove the promotion from that slot."],
  ["superAdmin", "/admin/manageAdmins", "Staff accounts", "Create a separate account for each staff member. Review or change access using Edit permissions. Disable accounts when access ends."],
  ["superAdmin", "/admin/settings/markets", "Delivery markets", "Set currency, exchange rate, tax treatment and shipping rules for each market. Review payment-provider support for the currency before enabling it."],
  ["superAdmin", "/admin/settings/rewards", "Rewards and referrals", "Review the earning and redemption rates before activation. Eligible paid orders settle after delivery and the seven-day return window."],
  ["superAdmin", "/admin/settings/cart-recovery", "Cart recovery", "Check SMTP delivery before enabling reminders. Set the delay and review the send outcomes here."],
];

const managerTopics = [
  ["", "/manager/enquiries", "Product enquiries", "Review enquiries assigned to your account and update stock using the enquiry’s edit action."],
  ["", "/manager/orders", "Orders", "Open an assigned order to confirm its items and check its current status."],
];

export default function Help() {
  const { pathname } = useLocation();
  const user = useSelector((state) => state.user.user);
  const manager = pathname.startsWith("/manager");
  const topics = manager ? managerTopics : adminTopics.filter(([permission]) =>
    permission === "superAdmin"
      ? user?.role === "superAdmin" && !user.preview
      : user?.role === "superAdmin" || user?.permissions?.some((value) => value === permission || value === `${permission}:view`));

  return (
    <main className="mx-auto max-w-5xl p-5 md:p-8">
      <h1 className="text-2xl font-bold">Staff guide</h1>
      <p className="mb-6 mt-2">Use your assigned staff account. Ask the store administrator if you need access to another part of the store.</p>
      <div className="grid gap-4 md:grid-cols-2">
        {topics.map(([, path, title, description]) => (
          <section key={path} className="rounded-xl border border-gray-200 bg-white p-5">
            <h2 className="text-lg font-semibold"><Link className="underline underline-offset-4" to={path}>{title}</Link></h2>
            <p className="mt-2 leading-relaxed">{description}</p>
          </section>
        ))}
      </div>
    </main>
  );
}
