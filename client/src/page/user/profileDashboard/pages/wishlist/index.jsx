import React, { useEffect, useMemo, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import Was from '@/components/pbd/Was';
import { Link } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import PbdPage, { Crumb, Heading } from "@/components/pbd/PbdPage";
import Icon from "@/components/pbd/PbdIcon";
import { money } from "@/page/user/components/checkout-reference";
import { URL } from "../../../../../Common/api";
import { config } from "../../../../../Common/configurations";
import { getImageUrl } from "../../../../../Common/functions";
import { getWishlist, deleteEntireWishlist, deleteOneProductFromWishlist } from "../../../../../redux/actions/user/wishlistActions";
import { previewCatalog } from "../../../others/shop-catalog";

const WishList = () => {
  const dispatch = useDispatch();
  const { wishlist, loading, error } = useSelector((state) => state.wishlist);
  const [busyId, setBusyId] = useState(null);
  const confirmRef = useRef(null);

  useEffect(() => {
    dispatch(getWishlist());
  }, []);

  const clearWishlist = () => {
    dispatch(deleteEntireWishlist());
  };

  const products = useMemo(() => wishlist.map((item, index) => {
    const product = item?.product || item;
    const fallback = previewCatalog[index % previewCatalog.length];
    return {
      id: product?._id || `wishlist-${index}`,
      name: product?.name || fallback.name,
      image: product?.imageURL ? getImageUrl(product.imageURL, URL) : fallback.image,
      markup: product?.markup,
      price: product?.price !== null && product?.price !== undefined && product?.price !== "" && Number.isFinite(Number(product.price)) ? Number(product.price) : null,
      description: product?.description || fallback.description,
      category: typeof product?.category === "object" ? product.category?.name : product?.category,
      raw: product,
    };
  }).filter(product => product.raw), [wishlist]);

  const addToCart = async (product) => {
    setBusyId(product.id);
    try {
      const token = null; // Guest-only store: the cart and wishlist live in this browser, never on a member account.
      if (!token) {
        const raw = localStorage.getItem("guest_cart");
        const items = raw ? JSON.parse(raw) : [];
        const found = items.find(item => (item.product?._id || item.product) === product.id);
        if (found) found.quantity = Number(found.quantity || 0) + 1;
        else items.push({ product: product.raw, quantity: 1, attributes: {} });
        localStorage.setItem("guest_cart", JSON.stringify(items));
        window.dispatchEvent(new Event("guest_cart_updated"));
      } else {
        await axios.post(`${URL}/user/cart`, { product: product.id, quantity: 1, attributes: {} }, config);
      }
      toast.success("Added to cart");
    } catch (requestError) {
      toast.error(requestError.response?.data?.error || "Could not add this item to your cart");
    } finally {
      setBusyId(null);
    }
  };

  const removeProduct = (id) => dispatch(deleteOneProductFromWishlist(id));

  return <PbdPage>
    <Crumb current="Your wishlist" />
    <Heading eyebrow="YOUR SELECTION" title="Your wishlist">Save the safety footwear you are considering and return to it whenever you need.</Heading>
    <div className="v1-toolbar">
      <span aria-live="polite">{products.length} saved {products.length === 1 ? "item" : "items"}</span>
      <div className="v1-actions" style={{ margin: 0 }}><button className="v1-link" type="button" onClick={() => confirmRef.current?.showModal()} disabled={!products.length}>Clear wishlist</button></div>
    </div>
    {loading ? <p className="v2-status" role="status">Loading your saved products…</p> : products.length ? <div className="v1-products">
      {products.map(product => <article className="v1-card" key={product.id}>
        <div className="v1-photo">
          <Link to={`/product/${product.id}`} aria-label={`View ${product.name}`}><img src={product.image} alt={product.name} width="800" height="800" loading="lazy" /></Link>
          <button className="v1-heart" type="button" aria-pressed="true" aria-label={`Remove ${product.name} from wishlist`} onClick={() => removeProduct(product.id)}><Icon name="heart" /></button>
        </div>
        <div className="v1-card-body">
          <span className="v1-small">{product.category || "Safety shoes"}</span>
          <h3>{product.name}</h3>
          <p className="v1-small">{product.description}</p>
          <div className="v1-price">{product.price === null ? "Request price" : money(product.price, "EUR")}<Was price={product.price} markup={product.markup ?? product.raw?.markup} /></div>
          <Link className="btn ghost" to={`/product/${product.id}`}>View product →</Link>
          <button className="btn primary" type="button" onClick={() => addToCart(product)} disabled={busyId === product.id}>{busyId === product.id ? "Adding…" : "Add to cart"}</button>
        </div>
      </article>)}
    </div> : <div className="v1-empty">
      <Icon name="heart" />
      <h2>Nothing saved yet<span>.</span></h2>
      <p>Explore our collections and save your preferred models for later.</p>
      <Link className="btn primary" to="/collections">Explore safety shoes<Icon name="arrow" /></Link>
    </div>}
    <div className="v1-actions">
      <Link className="btn ghost" to="/collections">Continue shopping<Icon name="arrow" /></Link>
      <Link className="btn ghost" to="/track-order">Track order<Icon name="arrow" /></Link>
    </div>
    <dialog ref={confirmRef} className="v2-dialog" aria-labelledby="v2-clear-title">
      <h2 id="v2-clear-title">Clear wishlist?</h2>
      <p>This will remove all saved items.</p>
      <div className="v1-actions">
        <button className="btn primary" type="button" onClick={() => { clearWishlist(); confirmRef.current?.close(); }}>Clear all</button>
        <button className="btn ghost" type="button" onClick={() => confirmRef.current?.close()}>Keep items</button>
      </div>
    </dialog>
  </PbdPage>;
};

export default WishList;
