import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { Link } from "react-router-dom";
import axios from "axios";
import toast from "react-hot-toast";
import { ArrowRight, Heart, ShoppingBag, Trash2 } from "lucide-react";
import { URL } from "../../../../../Common/api";
import { config } from "../../../../../Common/configurations";
import { getImageUrl } from "../../../../../Common/functions";
import { getWishlist, deleteEntireWishlist, deleteOneProductFromWishlist } from "../../../../../redux/actions/user/wishlistActions";
import { previewCatalog } from "../../../others/shop-catalog";
import "./wishlist.css";
import "../../../others/card-design.css";

const WishList = () => {
  const dispatch = useDispatch();
  const { wishlist, loading, error } = useSelector((state) => state.wishlist);
  const [busyId, setBusyId] = useState(null);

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
      price: product?.price !== null && product?.price !== undefined && product?.price !== "" && Number.isFinite(Number(product.price)) ? Number(product.price) : null,
      description: product?.description || fallback.description,
      category: typeof product?.category === "object" ? product.category?.name : product?.category,
      raw: product,
    };
  }).filter(product => product.raw), [wishlist]);

  const addToCart = async (product) => {
    setBusyId(product.id);
    try {
      const token = localStorage.getItem("token");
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

  return <main className="ps-wishlist">
    <section className="ps-wishlist-hero">
      <img src="/images/home/shop-hero-shoe.png" alt="PITBULL safety footwear" />
      <div className="ps-wishlist-hero-copy"><p>Your saved safety footwear, ready when you are.</p><h1>Wishlist</h1></div>
      <span className="ps-wishlist-count">{products.length} saved {products.length === 1 ? "product" : "products"}</span>
    </section>
    <section className="ps-wishlist-content">
      <div className="ps-wishlist-toolbar"><span>{products.length} {products.length === 1 ? "product" : "products"}</span><button onClick={clearWishlist} disabled={!products.length}><Trash2 size={14}/> Clear wishlist</button></div>
      {loading ? <div className="ps-wishlist-empty"><div className="ps-wishlist-spinner"/><p>Loading your saved products…</p></div> : products.length ? <div className="ps-wishlist-grid">
        {products.map(product => <article className="ps-wishlist-card" key={product.id}>
          <div className="ps-wishlist-art"><Link to={`/product/${product.id}`} aria-label={`View ${product.name}`}><img src={product.image} alt={product.name}/></Link><span className="ps-wishlist-badge">Best seller</span><button className="ps-wishlist-heart" onClick={() => removeProduct(product.id)} aria-label={`Remove ${product.name} from wishlist`}><Heart size={16} fill="#9cff00"/></button></div>
          <div className="ps-wishlist-card-copy"><span>{product.category || "Safety shoes"}</span><h2>{product.name}</h2><p>{product.description}</p><div className="ps-wishlist-price">{product.price === null ? "Request price" : `⃃ ${product.price.toLocaleString()}`}</div><button className="ps-wishlist-buy" onClick={() => addToCart(product)} disabled={busyId === product.id}>{busyId === product.id ? "Adding…" : <>Add to cart <ShoppingBag size={15}/></>}</button></div>
        </article>)}
      </div> : <div className="ps-wishlist-empty"><div className="ps-wishlist-empty-icon"><Heart size={28}/></div><h2>Your wishlist is empty</h2><p>Save the products you want to come back to when you’re ready.</p><Link to="/collections">Explore products <ArrowRight size={15}/></Link></div>}
    </section>
  </main>;
};

export default WishList;

