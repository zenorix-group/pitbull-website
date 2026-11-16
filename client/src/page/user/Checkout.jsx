import React, { useEffect, useRef, useState } from "react";
import { useSearchParams } from "react-router-dom";
import CheckoutDesign from "./components/CheckoutDesign";
import { getAddresses } from "../../redux/actions/user/addressActions";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import axios from "axios";
import { URL } from "../../Common/api";
import { config } from "../../Common/configurations";
import { clearCartOnOrderPlaced, setShipping, calculateTotalPrice } from "../../redux/reducers/user/cartSlice";
import { getShippingCharge } from "../../Common/shippingCharges";
import { getCart } from "../../redux/actions/user/cartActions";
import { cartToItems, trackBeginCheckout, trackPurchase } from "../../lib/analytics";

const Checkout = () => {
  const [params] = useSearchParams();
  const preview = params.get("preview") === "1";
  const checkoutDetailsRef = useRef({});
  const checkoutAddressRef = useRef({});
  const dispatch = useDispatch();
  const navigate = useNavigate();

  const { user } = useSelector((state) => state.user);

  // Cart from Redux
  const { cart, loading, error } = useSelector((state) => state.cart);
  const { totalPrice, shipping, discount, tax, couponType, couponCode, appliedCoupons } = useSelector(
    (state) => state.cart
  );
  const { addresses } = useSelector((state) => state.address);

  // Fetch cart on mount (in case user navigated directly to checkout)
  useEffect(() => {
    if (!preview) dispatch(getCart());
    if (user && !preview) dispatch(getAddresses());
  }, [dispatch, preview, user]);

  // Recalculate total price whenever cart items change
  useEffect(() => {
    if (!preview) dispatch(calculateTotalPrice());
  }, [cart, preview, dispatch]);

  let offer = 0;

  if (couponType === "percentage") {
    offer = (totalPrice * discount) / 100;
  } else {
    offer = discount;
  }

  const finalTotal = totalPrice + shipping + tax - offer;

  // begin_checkout: once, when the cart has loaded with items
  const checkoutTracked = useRef(false);
  useEffect(() => {
    if (preview || checkoutTracked.current || loading || !cart || cart.length === 0) return;
    checkoutTracked.current = true;
    trackBeginCheckout(cartToItems(cart), totalPrice);
  }, [cart, loading, preview]);

  // purchase: call with the saved order, before the cart is cleared
  const firePurchase = (order) =>
    trackPurchase({
      transactionId: order.orderId || order._id,
      value: order.totalPrice,
      items: cartToItems(cart),
      shipping: order.shipping,
      coupon: order.couponCode,
    });

  // Address Selection (for logged-in users this is an _id; for guests it is the string "guest")
  const [selectedAddress, setSelectedAddress] = useState("");
  // Guest address object
  const [guestAddress, setGuestAddress] = useState(null);

  // Recalculate shipping charge whenever the selected address changes
  useEffect(() => {
    if (preview) return;
    if (guestAddress) {
      // Guest flow: use the inline address object
      dispatch(setShipping(getShippingCharge(guestAddress.pinCode || null, totalPrice)));
    } else if (selectedAddress && addresses && addresses.length > 0) {
      const addr = addresses.find((a) => a._id === selectedAddress);
      if (addr && addr.pinCode) {
        dispatch(setShipping(getShippingCharge(addr.pinCode, totalPrice)));
      } else {
        dispatch(setShipping(getShippingCharge(null, totalPrice)));
      }
    }
  }, [selectedAddress, addresses, guestAddress, user, totalPrice, dispatch, preview]);

  // Payment Selection
  const [selectedPayment, setSelectedPayment] = useState("razorPay");
  const handleSelectedPayment = (e) => {
    setSelectedPayment(e.target.value);
  };
  // Additional Note
  const [additionalNotes, setAdditionalNotes] = useState("");

  // Page switching
  const [orderPlacedLoading, setOrderPlacedLoading] = useState(false);


  // ── Helper: build guest order items from localStorage cart ──
  const buildGuestItems = () => {
    return (cart || []).map((item) => ({
      productId: item.product?._id || item.product,
      quantity: item.quantity,
      attributes: item.attributes || {},
    }));
  };

  // ── Guest order placement (COD) ──
  const placeGuestOrder = async (paymentMode, razorpayResponse) => {
    setOrderPlacedLoading(true);
    try {
      const items = buildGuestItems();
      const body = {
        items,
        address: guestAddress,
        paymentMode,
        notes: [additionalNotes, JSON.stringify(checkoutDetailsRef.current)].filter(Boolean).join("\n"),
        guestEmail: guestAddress?.email || "",
        guestPhone: guestAddress?.phoneNumber || "",
      };

      const orderResponse = await axios.post(`${URL}/public/guest-order`, body, config);
      const { order } = orderResponse.data;

      // If Razorpay, verify payment
      if (paymentMode === "razorPay" && razorpayResponse) {
        await axios.post(
          `${URL}/public/guest-razor-verify`,
          { ...razorpayResponse, order: order._id },
          config
        );
      }

      const formattedOrderData = {
        orderId: order.orderId || order._id,
        _id: order._id,
        totalPrice: order.totalPrice.toFixed(2),
        deliveryDate: order.deliveryDate,
      };

      toast.success("Order Placed Successfully!");
      firePurchase(order);
      dispatch(clearCartOnOrderPlaced());
      localStorage.removeItem("guest_cart");
      try { window.dispatchEvent(new Event("guest_cart_updated")); } catch (e) { }

      navigate("/order-confirmation", { state: { ...formattedOrderData, currency: "INR", items: cart, subtotal: totalPrice, shipping: order.shipping ?? shipping, tax: order.tax ?? tax, discount: offer, email: guestAddress?.email || user?.email, address: checkoutAddressRef.current.address || guestAddress || addresses.find(a => a._id === selectedAddress), authenticated: !!user, status: order.status || "Order Placed" } });
      setOrderPlacedLoading(false);
    } catch (error) {
      console.error("Guest order error:", error);
      toast.error(error.response?.data?.error || "Something went wrong. Please try again.");
      setOrderPlacedLoading(false);
    }
  };

  // ── Logged-in: Razor Pay — save order after payment ──
  const saveOrder = async (response) => {
    setOrderPlacedLoading(true);

    try {
      const orderResponse = await axios.post(
        `${URL}/user/order`,
        {
          notes: [additionalNotes, JSON.stringify(checkoutDetailsRef.current)].filter(Boolean).join("\n"),
          address: checkoutAddressRef.current.id || selectedAddress,
          paymentMode: selectedPayment,
        },
        config
      );

      const { order } = orderResponse.data;

      await axios.post(
        `${URL}/user/razor-verify`,
        { ...response, order: order._id },
        config
      );

      const formattedOrderData = {
        orderId: order.orderId || order._id,
        _id: order._id,
        totalPrice: order.totalPrice.toFixed(2),
        deliveryDate: order.deliveryDate,
      };

      toast.success("Order Placed");
      firePurchase(order);
      dispatch(clearCartOnOrderPlaced());

      navigate("/order-confirmation", { state: { ...formattedOrderData, currency: "INR", items: cart, subtotal: totalPrice, shipping: order.shipping ?? shipping, tax: order.tax ?? tax, discount: offer, email: guestAddress?.email || user?.email, address: checkoutAddressRef.current.address || guestAddress || addresses.find(a => a._id === selectedAddress), authenticated: !!user, status: order.status || "Order Placed" } });
      setOrderPlacedLoading(false);
    } catch (error) {
      console.error("Order placement error:", error);
      toast.error(error.response?.data?.error || "Something went wrong. Please try again.");
      setOrderPlacedLoading(false);
    }
  };

  // ── Initiate Razorpay payment ──
  const initiateRazorPayPayment = async () => {
    setOrderPlacedLoading(true);
    try {
      if (!window.Razorpay) throw new Error("Payment service is unavailable.");
      // Use public endpoints for guests, user endpoints for logged-in
      const keyUrl = user ? `${URL}/user/razor-key` : `${URL}/public/razor-key`;
      const orderUrl = user ? `${URL}/user/razor-order` : `${URL}/public/razor-order`;

      const {
        data: { key },
      } = await axios.get(keyUrl, config);

      const payload = {
        address: user ? (checkoutAddressRef.current.id || selectedAddress) : guestAddress,
        notes: [additionalNotes, JSON.stringify(checkoutDetailsRef.current)].filter(Boolean).join("\n"),
        paymentMode: "razorPay",
        isGuest: !user,
        guestEmail: guestAddress?.email || "",
        guestPhone: guestAddress?.phoneNumber || "",
        items: buildGuestItems(),
        discount: user ? discount : 0,
        couponType: user ? couponType : "",
        couponCode: user ? (appliedCoupons || []).map(c => c.code).join(", ") : couponCode || "",
        appliedCoupons: user ? appliedCoupons : [],
      };

      const {
        data: { order },
      } = await axios.post(orderUrl, { amount: parseInt(finalTotal * 100), payload }, config);

      const prefillName = user
        ? `${user.firstName || ""} ${user.lastName || ""}`.trim()
        : guestAddress
          ? `${guestAddress.firstName || ""} ${guestAddress.lastName || ""}`.trim()
          : "";
      const prefillEmail = user?.email || guestAddress?.email || "";
      const prefillContact = user?.phoneNumber || guestAddress?.phoneNumber || "";

      let options = {
        key: key,
        amount: parseInt(finalTotal * 100),
        currency: "INR",
        name: "PITBULL",
        description: "Order Payment",
        order_id: order.id,
        handler: function (response) {
          if (user) {
            saveOrder(response);
          } else {
            placeGuestOrder("razorPay", response);
          }
        },
        prefill: {
          name: prefillName,
          email: prefillEmail,
          contact: prefillContact,
        },
        notes: {
          address: "PITBULL",
        },
        theme: {
          color: "#2b2b30",
        },
      };

      options.modal = { ondismiss: () => setOrderPlacedLoading(false) };
      const razor = new window.Razorpay(options);
      razor.open();

      razor.on("payment.failed", function (response) {
        toast.error(response.error.description || "Payment failed");
        setOrderPlacedLoading(false);
      });
    } catch (error) {
      console.error("Error initiating payment:", error);
      toast.error("Failed to initiate payment. Please try again.");
      setOrderPlacedLoading(false);
    }
  };

  // ── Place order button handler ──
  const placeOrder = async (details = {}) => {
    if (orderPlacedLoading) return;
    const { deliveryAddress, ...billingDetails } = details;
    checkoutDetailsRef.current = billingDetails;
    if (cart.length === 0) {
      toast.error("Add product to cart");
      return;
    }

    // Address validation
    if (!user && !guestAddress) {
      toast.error("Please add a delivery address");
      return;
    }
    if (user) {
      if (!deliveryAddress?.address) return toast.error("Please enter a delivery address.");
      setOrderPlacedLoading(true);
      try {
        const saved = addresses.find(a => ["firstName", "lastName", "address", "city", "regionState", "pinCode", "country", "email", "phoneNumber"].every(k => String(a[k] || "") === String(deliveryAddress[k] || "")));
        const address = saved || (await axios.post(`${URL}/user/address`, deliveryAddress, { ...config, timeout: 15000 })).data.address;
        if (!address?._id) throw new Error("Unable to save delivery address.");
        checkoutAddressRef.current = { id: address._id, address };
        setSelectedAddress(address._id);
      } catch (err) {
        toast.error(err.response?.data?.error || "Unable to save delivery address. Please try again.");
        setOrderPlacedLoading(false);
        return;
      }
    }

    if (!selectedPayment) {
      toast.error("Please select a payment mode");
      return;
    }

    if (selectedPayment === "razorPay") {
      initiateRazorPayPayment();
      return;
    }

    if (selectedPayment === "cashOnDelivery") {
      toast.error("Cash on Delivery is currently unavailable.");
      return;
    }

    toast.error("Invalid payment method selected.");
  };

  return <CheckoutDesign {...{preview, user, addresses, cart, totalPrice, shipping, tax, offer, finalTotal, loading, error, orderPlacedLoading, selectedAddress, setSelectedAddress, guestAddress, setGuestAddress, additionalNotes, setAdditionalNotes, selectedPayment, handleSelectedPayment, placeOrder, appliedCoupons}} />;
};

export default Checkout;
