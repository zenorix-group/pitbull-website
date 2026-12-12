const labels = {
  pending: "Pending",
  processing: "Confirmed",
  shipped: "Shipped",
  delivered: "Delivered",
  canceled: "Cancelled",
  cancelled: "Cancelled",
  returned: "Returned",
};

export const orderStatusLabel = (status) => labels[status] || status || "";
