import React from "react";

const features = [
  ["dashboard", "Dashboard", ["view"]],
  ["reports", "Reports", ["view"]],
  ["products", "Products", ["view", "add", "edit", "delete"]],
  ["categories", "Categories", ["view", "add", "edit", "delete"]],
  ["orders", "Orders", ["view", "edit"]],
  ["enquiries", "Business enquiries", ["view", "edit"]],
  ["payments", "Payments", ["view"]],
  ["coupons", "Voucher codes", ["view", "add", "edit", "delete"]],
  ["users", "Customers", ["view", "add", "edit", "delete"]],
  ["banners", "Banners", ["view", "add", "edit", "delete"]],
  ["announcements", "Announcements", ["view", "add", "edit", "delete"]],
  ["faqs", "FAQs", ["view", "add", "edit", "delete"]],
];

const actions = features.flatMap(([key, , names]) => names.map((action) => `${key}:${action}`));

export function staffPermissions(values = []) {
  return actions.filter((action) => values.includes(action) || values.includes(action.split(":")[0]));
}

export default function StaffPermissions({ selected, onChange, disabled = false }) {
  return (
    <fieldset disabled={disabled} className="my-3 rounded-xl border border-gray-200 bg-gray-50 p-4">
      <legend className="px-1 font-semibold">Staff permissions</legend>
      <button type="button" className="mb-3 text-sm font-semibold underline"
        onClick={() => onChange(selected.length === actions.length ? [] : actions)}>
        {selected.length === actions.length ? "Clear all" : "Select all"}
      </button>
      <div className="grid gap-3 sm:grid-cols-2">
        {features.map(([key, label, names]) => (
          <fieldset key={key} className="rounded-lg border border-gray-200 bg-white p-3">
            <legend className="px-1 text-sm font-semibold">{label}</legend>
            <div className="flex flex-wrap gap-x-3 gap-y-2">
              {names.map((action) => {
                const permission = `${key}:${action}`;
                return <label key={permission} className="inline-flex items-center gap-1.5 text-sm">
                  <input type="checkbox" checked={selected.includes(permission)}
                    onChange={(event) => onChange(event.target.checked
                      ? [...selected, permission]
                      : selected.filter((value) => value !== permission))} />
                  {action}
                </label>;
              })}
            </div>
          </fieldset>
        ))}
      </div>
    </fieldset>
  );
}
