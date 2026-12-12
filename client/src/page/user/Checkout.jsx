import { useEffect, useRef, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import axios from "axios";
import toast from "react-hot-toast";
import CheckoutDesign from "./components/CheckoutDesign";
import { URL } from "../../Common/api";
import { getCart } from "../../redux/actions/user/cartActions";
import { cartToItems, trackBeginCheckout, trackConfirmedOrder } from "../../lib/analytics";
import { useCartRecovery } from "./useCartRecovery";
import { clearGuestCart, confirmationPath, confirmationState } from "./pendingPayment";

const options = { withCredentials: true, timeout: 20000 };
const message = (error, fallback) => error.response?.data?.error || error.message || fallback;
export default function Checkout() {
  const [params] = useSearchParams();
  const preview = import.meta.env.DEV && params.get("preview") === "1";
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const cartState = useSelector(state => state.cart);
  const cart = cartState.cart || [];
  const [additionalNotes, setAdditionalNotes] = useState("");
  const [address, setAddress] = useState(null);
  const [markets, setMarkets] = useState([]);
  const [marketError, setMarketError] = useState("");
  const [marketAttempt, setMarketAttempt] = useState(0);
  const [localCoupon, setLocalCoupon] = useState("");
  const [quoteResult, setQuoteResult] = useState(null);
  const [quoteAttempt, setQuoteAttempt] = useState(0);
  const [orderPlacedLoading, setOrderPlacedLoading] = useState(false);
  const orderBusy = useRef(false);
  const tracked = useRef(false);
  const market = markets.find(item => item.country === address?.country);
  const quotesUrl = `${URL}/public/checkout/quote`;
  const items = cart.map(item => ({ productId: item.product?._id || item.product, quantity: item.quantity, attributes: item.attributes || {} }));
  const payload = {
    country: address?.country || "",
    postalCode: address?.pinCode || "",
    mode: "cart",
    items,
    ...(localCoupon && { couponCodes: [localCoupon] }),
  };
  const requestBody = JSON.stringify(payload);
  const requestKey = `${requestBody}:${quoteAttempt}`;
  const canQuote = !preview && !cartState.loading && !cartState.error &&
    !!market && items.length > 0 && (!market.postalRequired || Boolean(payload.postalCode.trim()));
  const quote = quoteResult?.key === requestKey ? quoteResult.quote : null;
  const quoteError = quoteResult?.key === requestKey ? quoteResult.error : "";
  const reminder = useCartRecovery({
    active: !preview, scope: "public", requestBody, hasItems: items.length > 0,
    email: address?.email, paying: orderPlacedLoading,
  });

  useEffect(() => {
    if (!preview) dispatch(getCart());
  }, [dispatch, preview]);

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
    if (!canQuote) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      axios.post(quotesUrl, JSON.parse(requestBody), { ...options, signal: controller.signal })
        .then(({ data }) => setQuoteResult({ key: requestKey, quote: data.quote }))
        .catch(error => {
          if (!controller.signal.aborted) setQuoteResult({ key: requestKey, error: message(error, "Could not confirm the total.") });
        });
    }, 250);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [canQuote, requestBody, quotesUrl, requestKey]);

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

  async function placeOrder({ deliveryAddress }) {
    if (orderBusy.current || !quote) return;
    orderBusy.current = true;
    setOrderPlacedLoading(true);
    try {
      const { data } = await axios.post(`${URL}/public/place-order`, {
        ...payload, address: deliveryAddress,
        ...reminder.paymentFields(),
        notes: additionalNotes,
        expectedAmount: quote.amount, expectedCurrency: quote.currency,
        expectedCourierId: quote.carrier?.courierId,
      }, options);
      const { order, quote: placed } = data;
      trackConfirmedOrder(order, placed);
      clearGuestCart();
      dispatch(getCart());
      reminder.finish();
      navigate(confirmationPath(order), { state: confirmationState(order, placed) });
    } catch (error) {
      if (error.response?.status === 409) setQuoteAttempt(attempt => attempt + 1);
      toast.error(message(error, "Could not place your order. Please try again."));
    } finally {
      orderBusy.current = false;
      setOrderPlacedLoading(false);
    }
  }

  return <CheckoutDesign
    {...{ preview, cart, quote, quoteError, marketError, markets, market, localCoupon, additionalNotes,
      setAdditionalNotes, orderPlacedLoading, placeOrder, changeLocalCoupon }}
    setGuestAddress={setAddress}
    loading={cartState.loading} error={cartState.error}
    quoteLoading={canQuote && !quote && !quoteError}
    retryMarkets={() => setMarketAttempt(attempt => attempt + 1)}
    retryQuote={() => setQuoteAttempt(attempt => attempt + 1)}
    reminder={reminder}
    appliedCoupons={localCoupon ? [{ code: localCoupon }] : []}
  />;
}
