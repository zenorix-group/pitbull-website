import React, { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { AiFillHeart, AiOutlineHeart } from "react-icons/ai";
import axios from "axios";
import JustLoading from "../../components/JustLoading";
import DescReview from "./components/DescReview";
import Quantity from "./components/Quantity";
import toast from "react-hot-toast";
import { URL } from "../../Common/api";
import { config } from "../../Common/configurations";
import { getImageUrl } from "../../Common/functions";
import { useDispatch, useSelector } from "react-redux";
import { addToWishlist } from "../../redux/actions/user/wishlistActions";
import ProductDetailsStarAndRating from "./components/ProductDetailsStarAndRating";
import { addToBuyNowStore } from "../../redux/reducers/user/buyNowSlice";
import ImageZoom from "../../components/ImageZoom";
import FAQAccordion from "../../components/FAQAccordion";
import ProductCoupons from "../../components/User/ProductCoupons";
import { trackViewItem, trackAddToCart } from "../../lib/analytics";

const ProductDetails = () => {  
  const { id } = useParams();
  const dispatch = useDispatch();
  const navigate = useNavigate();

  let [product, setProduct] = useState({});
  let [loading, setLoading] = useState(false);
  let [error, setError] = useState(false);
  let [currentImage, setCurrentImage] = useState("");

  // Adding a product to wishlist
  const dispatchAddWishlist = () => {
    // Pass full product object so guest wishlist can store useful info in localStorage
    dispatch(addToWishlist({ product }));
  };

  // Product loading when the page loads
  const loadProduct = async () => {
    setLoading(true);
    try {
      const { data } = await axios.get(`${URL}/user/product/${id}`, {
        withCredentials: true,
      });

      if (data) {
        setProduct(data.product);
        setLoading(false);
        setCurrentImage(data.product.imageURL);
        trackViewItem(data.product);
      }
    } catch (error) {
      setLoading(false);
      setError(error);
    }
  };

  useEffect(() => {
    loadProduct();
  }, [id]);

  let [count, setCount] = useState(1);

  const increment = async () => {
    const { data } = await axios.get(
      `${URL}/user/product-quantity/${id}`,
      config
    );

    if (data.stockQuantity > count) {
      setCount((c) => c + 1);
    } else {
      toast.error("Quantity Insufficient");
    }
  };

  const decrement = () => {
    if (count > 1) {
      setCount((c) => c - 1);
    }
  };

  const [cartLoading, setCartLoading] = useState(false);
  const addToCart = async () => {
    setCartLoading(true);
    try {
      const token = localStorage.getItem("token");
      if (!token) {
        const raw = localStorage.getItem("guest_cart");
        const arr = raw ? JSON.parse(raw) : [];
        const idx = arr.findIndex((it) => (it.product?._id || it.product) === id);
        if (idx >= 0) {
          arr[idx].quantity = (arr[idx].quantity || 0) + count;
        } else {
          arr.push({ product, quantity: count, attributes: {} });
        }
        localStorage.setItem("guest_cart", JSON.stringify(arr));
        try { window.dispatchEvent(new Event('guest_cart_updated')); } catch (e) {}
        toast.success("Added to cart");
      trackAddToCart(product, count);
        setCartLoading(false);
        return;
      }

      await axios.post(
        `${URL}/user/cart`,
        {
          product: id,
          quantity: count,
          attributes: {},
        },
        { ...config, withCredentials: true }
      );
      toast.success("Added to cart");
      trackAddToCart(product, count);
    } catch (error) {
      const err = error.response?.data?.error || "Something went wrong";
      toast.error(err);
    } finally {
      setCartLoading(false);
    }
  };

  // Checking if this product exists in the wishlist
  const { wishlist } = useSelector((state) => state.wishlist || { wishlist: [] });
  const listItems = Array.isArray(wishlist) ? wishlist : (wishlist?.items || []);
  const isProductInWishlist = (listItems || []).some((item) => {
    if (!item || !item.product) return false;
    return item.product._id === id || item.product === id;
  });

  const productFaqs = Array.isArray(product?.faqs)
    ? product.faqs
        .map((f) => ({
          q: (f?.question || "").toString().trim(),
          a: (f?.answer || "").toString().trim(),
        }))
        .filter((f) => f.q && f.a)
    : [];

  return (
    <div className="px-5 lg:px-40 py-20 bg-gray-100">
      {loading ? (
        <div className="min-h-screen flex items-center justify-center">
          <JustLoading size={20} />
        </div>
      ) : product ? (
        <>
          <div className="lg:flex gap-10 justify-center">
            {/* Product Images */}
            <div className="lg:w-1/2 bg-white p-5 rounded flex flex-col items-center h-fit">
              <div className="w-80 h-80 lg:w-96 lg:h-96 hidden lg:block">
                {currentImage && (
                  <ImageZoom
                    imageUrl={getImageUrl(currentImage, URL)}
                    width={400}
                    zoomedValue={820}
                    zoomedWidth={500}
                  />
                )}
              </div>
              <div className="w-80 lg:w-96 lg:h-96 lg:hidden mx-auto">
                {currentImage && (
                  <img
                    src={getImageUrl(currentImage, URL)}
                    alt="Product"
                    className="w-60 h-60 object-cover"
                  />
                )}
              </div>

              <div className="flex gap-1 lg:gap-5 mt-5">
                {product.moreImageURL &&
                  product.moreImageURL.map((image, i) => (
                    <div
                      key={i}
                      className={`flex justify-center items-center w-12 h-12 lg:w-20 lg:h-20 overflow-clip border ${
                        currentImage === image
                          ? "border-gray-500"
                          : "border-gray-300"
                      } hover:border-gray-500 p-2 cursor-pointer `}
                      onClick={() => setCurrentImage(image)}
                    >
                      <img
                        className="w-full h-full object-contain"
                        key={i}
                        src={getImageUrl(image, URL)}
                        alt={`Product view ${i + 1}`}
                        onError={(e) => {
                          // Log failing thumbnail URL for debugging on hosted environments
                          console.warn("Thumbnail failed to load:", e.target.src);
                          // Fallback to main image or a placeholder to avoid broken icon
                          e.target.onerror = null;
                          e.target.src = getImageUrl(product.imageURL || currentImage, URL) || "/fallback-product.png";
                        }}
                      />
                    </div>
                  ))}
              </div>
            </div>
            {/* Product Details */}
            <div className="lg:w-1/2">
              {product.numberOfReviews > 0 && (
                <ProductDetailsStarAndRating
                  numberOfReviews={product.numberOfReviews}
                  rating={product.rating}
                />
              )}
              <h1 className="text-2xl font-bold my-2">{product.name}</h1>

              <div className="flex gap-3 text-gray-500">
                <p>
                  Availability:{" "}
                  <span
                    className={`font-semibold capitalize ${
                      product.status === "published" && "text-green-600"
                    } ${product.status === "low quantity" && "text-red-600"}`}
                  >
                    {product.status === "published"
                      ? "In Stock"
                      : product.status}
                  </span>
                </p>
                <p>
                  Brand: <span className="font-semibold">Apple</span>{" "}
                </p>
                <p>
                  Category:{" "}
                  <span className="font-semibold">
                    {product.category && product.category.name}
                  </span>
                </p>
              </div>
              <p className="text-xl font-semibold my-2">
                <span className="text-blue-600">
                  {product.price != null
                    ? Number(product.price).toLocaleString("en-IN", {
                        style: "currency",
                        currency: "INR",
                        maximumFractionDigits: 2,
                      })
                    : ""}
                </span>

                {Number(product.markup) > 0 && Number(product.markup) > Number(product.price) && (
                  <>
                    <span className="text-gray-500 line-through ml-3">
                      {Number(product.markup).toLocaleString("en-IN", {
                        style: "currency",
                        currency: "INR",
                        maximumFractionDigits: 2,
                      })}
                    </span>
                    <span className="bg-orange-500 px-3 py-1 ml-5 text-base rounded">
                      {Math.max(
                        0,
                        Math.round(
                          ((Number(product.markup) - Number(product.price)) /
                            Number(product.markup)) *
                            100
                        )
                      )}%Off
                    </span>
                  </>
                )}
              </p>

              {/* Available Coupons & Offers */}
              <ProductCoupons productId={id} />
              {product.attributes &&
                product.attributes.slice(0, 4).map((at, index) => (
                  <div key={index}>
                    <p className="font-semibold text-gray-500 text-sm">
                      {at.name}
                    </p>
                    <p className="py-2 px-3 capitalize rounded bg-white ">
                      {at.value}
                    </p>
                  </div>
                ))}
              <div className="flex my-4 gap-3">
                <Quantity
                  count={count}
                  decrement={decrement}
                  increment={increment}
                />
                <button
                  onClick={addToCart}
                  className="w-full font-semibold text-blue-700 border border-blue-700 rounded-lg p-2 hover:bg-blue-700 hover:text-white"
                  disabled={cartLoading}
                >
                  {cartLoading ? "Loading" : "Add to Cart"}
                </button>
              </div>
              <div className="flex gap-3">
                <button
                  className="w-full font-semibold hover:bg-blue-500 rounded-lg p-2 bg-blue-700 text-white"
                  onClick={() => {
                    dispatch(addToBuyNowStore({ product, count }));
                    navigate(`/buy-now`);
                  }}
                >
                  Buy Now
                </button>

                {isProductInWishlist ? (
                  <div className="border border-gray-500 rounded-lg p-3">
                    <AiFillHeart />
                  </div>
                ) : (
                  <button
                    className="border border-gray-500 rounded-lg px-3 hover:bg-white"
                    onClick={dispatchAddWishlist}
                  >
                    <AiOutlineHeart />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Description + FAQs */}
          <div className="mt-6 bg-white p-5 rounded shadow">
            {(product?.description || product?.longDescription) && (
              <>
                <h2 className="text-lg font-semibold mb-2">Description</h2>
                {product?.description && (
                  <p className="text-gray-700 text-sm leading-relaxed">
                    {product.description}
                  </p>
                )}
                {product?.longDescription && (
                  <p className="text-gray-700 text-sm leading-relaxed mt-3 whitespace-pre-line">
                    {product.longDescription}
                  </p>
                )}
              </>
            )}

            {productFaqs.length > 0 && (
              <div className="mt-6">
                <h2 className="text-lg font-semibold mb-3">FAQs</h2>
                <FAQAccordion faqs={productFaqs} initialOpen={0} />
              </div>
            )}
          </div>

          <DescReview product={product} id={id} />
        </>
      ) : (
        <p>No Details</p>
      )}
    </div>
  );
};

export default ProductDetails;
