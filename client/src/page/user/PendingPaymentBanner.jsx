// Notice shown on cart/checkout while a previous guest payment is re-checked.
// eslint-disable-next-line react/prop-types
export default function PendingPaymentBanner({ status, dismiss }) {
  if (status === "idle") return null;
  const style = {
    margin: "16px auto", maxWidth: 1200, padding: "12px 16px", border: "1px solid #d4a72c",
    background: "#fff8e1", color: "#3d2f00", display: "flex", gap: 12, alignItems: "center",
    justifyContent: "space-between", flexWrap: "wrap", borderRadius: 6,
  };
  if (status === "checking") {
    return <div role="status" style={style}>Checking the status of your previous payment…</div>;
  }
  return <div role="alert" style={style}>
    <span>Your previous payment is being confirmed — check your email before paying again.</span>
    <button type="button" onClick={dismiss} style={{ textDecoration: "underline", fontWeight: 600 }}>Dismiss</button>
  </div>;
}
