import { useEffect, useState } from "react";
import axios from "axios";
import { URL } from "@/Common/api";

export default function CourierStatus({ orderId, active = true, checkoutEmail }) {
  const [shipment, setShipment] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!orderId || !active) return;
    const controller = new AbortController();
    setShipment(null);
    setError("");
    const path = `/order/${encodeURIComponent(orderId)}/shipment`;
    const options = { signal: controller.signal, timeout: 20000 };
    const request = checkoutEmail !== undefined
      ? axios.post(`${URL}/public${path}`, { email: checkoutEmail }, options)
      : axios.get(`${URL}/user${path}`, { ...options, withCredentials: true });
    request
      .then(({ data }) => setShipment(data.shipment))
      .catch(failure => {
        if (!controller.signal.aborted) setError(failure.response?.data?.error || "Courier status is temporarily unavailable.");
      });
    return () => controller.abort();
  }, [orderId, active, checkoutEmail]);

  if (!active) return null;
  if (error) return <p role="status">{error}</p>;
  if (!shipment) return <p role="status">Loading courier status…</p>;
  return <p role="status"><strong>{shipment.carrier || "Courier"}</strong> · {shipment.status}</p>;
}
