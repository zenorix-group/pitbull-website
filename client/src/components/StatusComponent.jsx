import React from "react";

// Text colours for the `plain` variant, which drops the pill background.
const plainColors = {
  pending: "text-cyan-500",
  processing: "text-orange-500",
  shipped: "text-blue-500",
  delivered: "text-green-500",
  cancelled: "text-red-500",
  canceled: "text-red-500",
  returned: "text-yellow-500",
  "return request": "text-amber-500",
  "return approved": "text-violet-500",
  "return rejected": "text-red-500",
  "pickup completed": "text-green-500",
  refunded: "text-amber-500",
};

const StatusComponent = ({ status, plain = false }) => {
  const label = status === "processing" ? "confirmed" : status;
  if (plain) {
    return <p className={`capitalize w-fit text-xs font-semibold ${plainColors[status] || "text-gray-500"}`}>{label}</p>;
  }

  let styleVar = "px-3 py-1 rounded-lg capitalize w-fit text-sm font-semibold ";
  if (status === "pending" || status === "draft") {
    styleVar += "bg-cyan-100 text-cyan-600";
  }

  if (status === "processing" || status === "low quantity") {
    styleVar += "bg-orange-100 text-orange-600";
  }

  if (
    status === "shipped" ||
    status === "unpublished" ||
    status === "return approved"
  ) {
    styleVar += "bg-gray-100 text-gray-600";
  }

  if (
    status === "delivered" ||
    status === "Active" ||
    status === "published" ||
    status === "success" ||
    status === "pickup completed"
  ) {
    styleVar += "bg-green-100 text-green-600";
  }

  if (
    status === "cancelled" ||
    status === "canceled" ||
    status === "Blocked" ||
    status === "out of stock" ||
    status === "return rejected"
  ) {
    styleVar += "bg-red-100 text-red-400";
  }

  if (status === "returned") {
    styleVar += "bg-yellow-100 text-yellow-600";
  }

  if (status === "return request" || status === "refunded") {
    styleVar += "bg-amber-100 text-amber-600";
  }

  return <p className={`${styleVar}`}>{label}</p>;
};

export default StatusComponent;
