import React, { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import axios from "axios";
import { URL } from "../../Common/api";
import { getImageUrl } from "../../Common/functions";
import Loading from "../../components/Loading";
import CourierStatus from "@/page/user/components/CourierStatus";
import { storeEmail } from "@/lib/storeContact";
import { TiTick } from "react-icons/ti";
import { BsBoxSeam, BsTruck, BsCheck2Circle } from "react-icons/bs";

const TrackOrder = () => {
  const { id } = useParams();
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [searchInput, setSearchInput] = useState(id || "");
  const [email, setEmail] = useState("");
  const [verifiedEmail, setVerifiedEmail] = useState("");

  const handleSearch = async (event) => {
    event.preventDefault();
    if (loading) return;
    const orderId = searchInput.trim().replace(/^#/, "");
    if (!orderId || !email.trim()) return;
    setLoading(true);
    setError(null);
    try {
      const checkoutEmail = email.trim();
      const response = await axios.post(`${URL}/public/order/${encodeURIComponent(orderId)}`, {
        email: checkoutEmail,
      }, { timeout: 12000 });
      setOrder(response.data.order);
      setVerifiedEmail(checkoutEmail);
    } catch (err) {
      setError(err.response?.data?.error || "Could not look up your order. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setSearchInput(id || "");
    setOrder(null);
    setVerifiedEmail("");
    setError(null);
  }, [id]);

  if (loading) return <Loading />;

  if (!order) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center px-4">
        <div className="max-w-md w-full bg-white p-8 rounded-2xl shadow-sm border border-gray-100">
          <div className="text-black text-5xl mb-6 flex justify-center">
            <BsBoxSeam />
          </div>
          <h2 className="text-2xl font-bold text-gray-800 text-center mb-2">Track Your Order</h2>
          <p className="text-gray-500 text-center mb-8">Enter your order number and the email you used at checkout.</p>
          
          <form onSubmit={handleSearch} className="space-y-4">
            <div>
              <label htmlFor="tracking-order" className="block text-xs font-bold text-gray-600 uppercase mb-1 ml-1">Order Number</label>
              <input
                id="tracking-order"
                type="text"
                placeholder="e.g. 1013"
                required
                maxLength={25}
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl focus:ring-2 focus:ring-black outline-none transition-all"
              />
            </div>
            <div>
              <label htmlFor="tracking-email" className="block text-xs font-bold text-gray-600 uppercase mb-1 ml-1">Checkout email</label>
              <input id="tracking-email" type="email" required autoComplete="email" maxLength={254}
                value={email} onChange={(event) => setEmail(event.target.value)}
                className="w-full px-4 py-3 bg-gray-50 border border-gray-100 rounded-xl focus:ring-2 focus:ring-black outline-none transition-all" />
            </div>
            <button type="submit" className="w-full bg-black text-white py-3 rounded-xl font-bold hover:bg-gray-800 transition-all transform active:scale-[0.98]">
              Track Now
            </button>
          </form>

          {error && <p role="alert" className="text-red-600 text-sm mt-4 text-center">{error}</p>}
        </div>
      </div>
    );
  }

  const steps = [
    { status: "pending", icon: <BsBoxSeam />, label: "Order Placed" },
    { status: "processing", icon: <BsCheck2Circle />, label: "Processing" },
    { status: "shipped", icon: <BsTruck />, label: "Dispatched" },
    { status: "delivered", icon: <TiTick />, label: "Delivered" },
  ];

  const currentStatusIndex = order ? steps.findIndex((s) => s.status === order.status) : 0;

  const money = amount => new Intl.NumberFormat(undefined, {
    style: "currency", currency: order.currency || "INR",
  }).format(amount || 0);

  return (
    <div className="min-h-screen bg-gray-50 pt-24 pb-16 px-4">
      <div className="max-w-4xl mx-auto">
        <div className="bg-white rounded-2xl shadow-sm overflow-hidden">
          {/* Header */}
          <div className="bg-black p-8 text-white">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div>
                <p className="text-gray-400 text-sm uppercase tracking-wider mb-1">Order Tracking</p>
                <h1 className="text-3xl font-bold">#{order.orderId || order._id}</h1>
              </div>
              <div className="text-right">
                <p className="text-gray-400 text-sm mb-1">Order Date</p>
                <p className="font-medium">{new Date(order.createdAt).toLocaleDateString("en-IN", { day: 'numeric', month: 'long', year: 'numeric' })}</p>
              </div>
            </div>
          </div>

          {/* Progress Bar */}
          <div className="p-8 border-b border-gray-100">
            <div className="relative flex justify-between">
              {/* Progress Line */}
              <div className="absolute top-1/2 left-0 w-full h-1 bg-gray-100 -translate-y-1/2 z-0"></div>
              <div 
                className="absolute top-1/2 left-0 h-1 bg-black -translate-y-1/2 z-0 transition-all duration-500"
                style={{ width: `${(currentStatusIndex / (steps.length - 1)) * 100}%` }}
              ></div>

              {steps.map((step, index) => (
                <div key={index} className="relative z-10 flex flex-col items-center">
                  <div className={`w-10 h-10 rounded-full flex items-center justify-center text-xl transition-colors duration-300 ${
                    index <= currentStatusIndex ? "bg-black text-white" : "bg-white border-2 border-gray-100 text-gray-300"
                  }`}>
                    {step.icon}
                  </div>
                  <p className={`mt-3 text-sm font-medium ${index <= currentStatusIndex ? "text-black" : "text-gray-400"}`}>
                    {step.label}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="grid md:grid-cols-2 gap-8 p-8">
            {/* Items */}
            <div>
              <h3 className="font-bold text-gray-800 mb-4 flex items-center gap-2">
                Order Items <span className="bg-gray-100 text-gray-600 text-xs py-1 px-2 rounded-full">{order.products.length}</span>
              </h3>
              <div className="space-y-4">
                {order.products.map((item, idx) => (
                  <div key={idx} className="flex gap-4 items-center">
                    <div className="w-16 h-16 bg-gray-50 rounded-lg overflow-hidden flex-shrink-0 border border-gray-100">
                      {item.productId?.imageURL?.[0] ? (
                        <img 
                          src={getImageUrl(item.productId.imageURL, URL)} 
                          alt={item.productId.name} 
                          className="w-full h-full object-contain" 
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center text-gray-300"><BsBoxSeam /></div>
                      )}
                    </div>
                    <div className="flex-1">
                      <h4 className="text-sm font-semibold text-gray-800 line-clamp-1">{item.productId?.name || "Product"}</h4>
                      <p className="text-xs text-gray-500">Qty: {item.quantity} × {money(item.price)}</p>
                    </div>
                    <p className="text-sm font-bold text-gray-800">{money(item.price * item.quantity)}</p>
                  </div>
                ))}
              </div>

              <div className="mt-8 pt-6 border-t border-gray-50 space-y-2">
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Subtotal</span>
                  <span>{money(order.subTotal)}</span>
                </div>
                <div className="flex justify-between text-sm text-gray-500">
                  <span>Shipping</span>
                  <span>{order.shipping === 0 ? "Free" : money(order.shipping)}</span>
                </div>
                <div className="flex justify-between text-lg font-bold text-gray-900 pt-2">
                  <span>Total Amount</span>
                  <span>{money(order.totalPrice)}</span>
                </div>
              </div>
            </div>

            {/* Delivery Info */}
            <div>
              <div className="bg-gray-50 rounded-xl p-6 mb-6 border border-gray-100">
                <h3 className="font-bold text-gray-800 mb-3">Delivery Destination</h3>
                <div className="text-sm text-gray-600 leading-relaxed">
                  <p>{[order.address?.city, order.address?.regionState, order.address?.country].filter(Boolean).join(", ")}</p>
                  {order.trackingAvailable && <CourierStatus orderId={order._id} checkoutEmail={verifiedEmail} />}
                </div>
              </div>

              <div className="bg-white border-2 border-dashed border-gray-100 rounded-xl p-6">
                <h3 className="font-bold text-gray-800 mb-2">Need Help?</h3>
                <p className="text-sm text-gray-500 mb-4">If you have any questions about your delivery, feel free to contact us.</p>
                <a href={`mailto:${storeEmail}`} className="text-sm font-bold text-black hover:underline underline-offset-4">
                  {storeEmail}
                </a>
              </div>
            </div>
          </div>
        </div>
        
        <div className="mt-8 flex flex-wrap justify-center gap-6">
           <button className="text-sm font-medium underline" onClick={() => {
             setOrder(null);
             setVerifiedEmail("");
           }}>Track another order</button>
           <Link to="/" className="text-sm font-medium text-gray-500 hover:text-black transition-colors">
             &larr; Back to Shop
           </Link>
        </div>
      </div>
    </div>
  );
};

export default TrackOrder;
