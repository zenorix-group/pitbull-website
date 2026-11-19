import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import toast from "react-hot-toast";
import CheckoutDesign from "./components/CheckoutDesign";
import { URL } from "../../Common/api";
import { getAddresses } from "../../redux/actions/user/addressActions";
import { getCart } from "../../redux/actions/user/cartActions";
import { emptyBuyNowStore } from "../../redux/reducers/user/buyNowSlice";
import { cartToItems, trackBeginCheckout, trackConfirmedOrder } from "../../lib/analytics";
import { useCartRecovery } from "./useCartRecovery";

const options = { withCredentials: true, timeout: 20000 };
const message = (error, fallback) => error.response?.data?.error || error.message || fallback;
let loadingPaymentSdk;

function loadPaymentSdk() {
  if (window.Razorpay) return Promise.resolve(window.Razorpay);
  loadingPaymentSdk ||= new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.razorpay.com/v1/checkout.js";
    script.async = true;
    const fail = () => {
      window.clearTimeout(timeout);
      script.remove();
      reject(new Error("The payment form could not load. Please try again."));
    };
    const timeout = window.setTimeout(fail, 12000);
    script.onerror = fail;
    script.onload = () => {
      if (!window.Razorpay) return fail();
      window.clearTimeout(timeout);
      resolve(window.Razorpay);
    };
    document.head.append(script);
  }).finally(() => { loadingPaymentSdk = null; });
  return loadingPaymentSdk;
}

export default function Checkout() {
  const [params] = useSearchParams();
  const location = useLocation();
  const preview = params.get("preview") === "1";
  const buyNow = params.get("buyNow") === "1";
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const user = useSelector(state => state.user.user);
  const cartState = useSelector(state => state.cart);
  const { product, quantity } = useSelector(state => state.buyNow);
  const addresses = useSelector(state => state.address.addresses);
  const cart = buyNow ? (product ? [{ product, quantity, attributes: product.selectedAttributes || {} }] : []) : (cartState.cart || []);
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [address, setAddress] = useState(null);
  const [markets, setMarkets] = useState([]);
  const [marketError, setMarketError] = useState("");
  const [marketAttempt, setMarketAttempt] = useState(0);
  const [localCoupon, setLocalCoupon] = useState(() => buyNow ? (location.state?.couponCode || params.get("coupon") || "") : "");
  const [quoteResult, setQuoteResult] = useState(null);
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [orderPlacedLoading, setOrderPlacedLoading] = useState(false);
  const [pendingConfirmation, setPendingConfirmation] = useState(null);
  const paymentBusy = useRef(false);
  const tracked = useRef(false);
  const market = markets.find(item => item.country === address?.country);
  const scope = user ? "user" : "public";
  const quotesUrl = `${URL}/${scope}/checkout/quote`;
  const items = cart.map(item => ({ productId: item.product?._id || item.product, quantity: item.quantity, attributes: item.attributes || {} }));
  const payload = {
    country: address?.country || "",
    postalCode: address?.pinCode || "",
    mode: buyNow ? "buy-now" : "cart",
    items,
    ...((!user || buyNow) && localCoupon && { couponCodes: [localCoupon] }),
  };
  const requestBody = JSON.stringify(payload);
  const couponKey = !buyNow && user ? (cartState.appliedCoupons || []).map(item => item.code).join(",") : "";
  const requestKey = `${scope}:${requestBody}:${couponKey}:${quoteAttempt}`;
  const canQuote = !preview && (buyNow || (!cartState.loading && !cartState.error)) &&
    !!market && items.length > 0 && (!market.postalRequired || Boolean(payload.postalCode.trim()));
  const quote = quoteResult?.key === requestKey ? quoteResult.quote : null;
  const quoteError = quoteResult?.key === requestKey ? quoteResult.error : "";
  const reminder = useCartRecovery({
    active: !preview && !buyNow, scope, userId: user?._id, requestBody, hasItems: items.length > 0,
    email: user ? undefined : address?.email, paying: orderPlacedLoading || Boolean(pendingConfirmation),
  });

  useEffect(() => {
    if (preview) return;
    if (!buyNow) dispatch(getCart());
    if (user?._id) dispatch(getAddresses());
  }, [dispatch, preview, buyNow, user?._id]);

  useEffect(() => {
    if (preview) return;
    const controller = new AbortController();
    setMarketError("");
    axios.get(`${URL}/public/markets`, { ...options, signal: controller.signal })
      .then(({ data }) => setMarkets(data.markets))
      .catch(error => {
        if (!controller.signal.aborted) setMarketError(message(error, "Could not load delivery countries."));
      });
    return () => controller.abort();
  }, [preview, marketAttempt]);

  useEffect(() => {
    if (!canQuote || pendingConfirmation) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      axios.post(quotesUrl, JSON.parse(requestBody), { ...options, signal: controller.signal })
        .then(({ data }) => setQuoteResult({ key: requestKey, quote: data.quote }))
        .catch(error => {
          if (!controller.signal.aborted) setQuoteResult({ key: requestKey, error: message(error, "Could not confirm the total.") });
        });
    }, 250);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [canQuote, requestBody, quotesUrl, requestKey, pendingConfirmation]);

  useEffect(() => {
    if (!quote || tracked.current) return;
    tracked.current = true;
    trackBeginCheckout(cartToItems(quote.items, quote.taxIncluded ? quote.taxRate : 0), undefined, quote.currency);
  }, [quote]);

  async function changeLocalCoupon(code) {
    const next = code.trim().toUpperCase();
    if (!next) {
      setLocalCoupon("");
      return;
    }
    if (!canQuote) throw new Error("Choose a delivery country and enter its postal code before applying a discount.");
    const updated = { ...payload, couponCodes: [next] };
    await axios.post(quotesUrl, updated, options);
    setLocalCoupon(next);
  }

  function releasePayment() {
    paymentBusy.current = false;
    setOrderPlacedLoading(false);
  }

  async function confirmPayment(response) {
    paymentBusy.current = true;
    setPendingConfirmation(response);
    setOrderPlacedLoading(true);
    try {
      const endpoint = user ? "user/razor-verify" : "public/guest-razor-verify";
      const { data } = await axios.post(`${URL}/${endpoint}`, response, options);
      const { order, quote: paid } = data;
      trackConfirmedOrder(order, paid);
      if (buyNow) dispatch(emptyBuyNowStore());
      else {
        if (!user) {
          localStorage.removeItem("guest_cart");
          window.dispatchEvent(new Event("guest_cart_updated"));
        }
        dispatch(getCart());
      }
      setPendingConfirmation(null);
      if (!buyNow) reminder.finish();
      navigate("/order-confirmation", { state: {
        ...order, orderId: order.orderId || order._id, items: paid.items,
        subtotal: paid.subtotal, discount: paid.discount, email: order.address.email, authenticated: Boolean(user),
      } });
    } catch (error) {
      toast.error(message(error, "Could not confirm payment. Please retry confirmation."));
    } finally {
      releasePayment();
    }
  }

  async function placeOrder(details) {
    if (paymentBusy.current || !quote || pendingConfirmation) return;
    paymentBusy.current = true;
    setOrderPlacedLoading(true);
    try {
      const Razorpay = await loadPaymentSdk();
      const { deliveryAddress, billingType, sameBilling, billingAddress, company, vatId, fiscalCode } = details;
      const billing = [
        billingType === "business" && company ? `Company: ${company}` : "",
        vatId ? `Tax ID: ${vatId}` : "",
        fiscalCode ? `Fiscal code: ${fiscalCode}` : "",
        !sameBilling && billingAddress ? `Billing address: ${billingAddress}` : "",
      ].filter(Boolean);
      const { data } = await axios.post(`${URL}/${scope}/razor-order`, {
        ...payload, address: { ...deliveryAddress, companyName: company },
        ...(!buyNow && reminder.paymentFields()),
        notes: [additionalNotes, ...billing].filter(Boolean).join("\n"),
        expectedAmount: quote.amount, expectedCurrency: quote.currency,
        expectedCourierId: quote.carrier?.courierId,
      }, options);
      const razor = new Razorpay({
        key: data.key, amount: data.order.amount, currency: data.order.currency, order_id: data.order.id,
        name: "PITBULL", description: "Order payment",
        handler: confirmPayment, modal: { ondismiss: releasePayment },
        prefill: {
          name: [deliveryAddress.firstName, deliveryAddress.lastName].join(" "),
          email: deliveryAddress.email, contact: deliveryAddress.phoneNumber,
        },
        theme: { color: "#10140b" },
      });
      razor.on("payment.failed", () => toast.error("Payment failed. Try again in the payment window or close it."));
      razor.open();
    } catch (error) {
      if (error.response?.status === 409) setQuoteAttempt(attempt => attempt + 1);
      toast.error(message(error, "Could not start the payment. Please try again."));
      releasePayment();
    }
  }

  return <CheckoutDesign
    {...{ preview, user, addresses, cart, quote, quoteError, marketError, markets, market, localCoupon, additionalNotes,
      setAdditionalNotes, orderPlacedLoading, placeOrder, pendingConfirmation, changeLocalCoupon }}
    setGuestAddress={setAddress}
    loading={!buyNow && cartState.loading} error={!buyNow && cartState.error}
    quoteLoading={canQuote && !quote && !quoteError && !pendingConfirmation}
    retryMarkets={() => setMarketAttempt(attempt => attempt + 1)}
    retryQuote={() => setQuoteAttempt(attempt => attempt + 1)}
    retryConfirmation={() => { if (!paymentBusy.current && pendingConfirmation) confirmPayment(pendingConfirmation); }}
    usesAccountCart={Boolean(user && !buyNow)}
    reminder={reminder}
    appliedCoupons={user && !buyNow ? (cartState.appliedCoupons || []) : (localCoupon ? [{ code: localCoupon }] : [])}
  />;
}
