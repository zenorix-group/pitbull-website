import React, { useEffect, useRef, useState } from "react";
import { readDraft, removeDraft, writeDraft } from "@/lib/productDraft";
import { AiOutlineSave, AiOutlineClose, AiOutlinePlus } from "react-icons/ai";
import { Link, useNavigate } from "react-router-dom";
import CustomFileInput from "../../Components/CustomFileInput";
import { useDispatch, useSelector } from "react-redux";
import { createProduct } from "../../../../redux/actions/admin/productActions";
import ConfirmModal from "../../../../components/ConfirmModal";
import BreadCrumbs from "../../Components/BreadCrumbs";
import toast from "react-hot-toast";
import { createNewCategory, getCategories } from "../../../../redux/actions/admin/categoriesAction";
import JustLoading from "../../../../components/JustLoading";
import CategoryForm, { canAddCategory } from "../categories/CategoryForm";
import ProductStorefrontOptionsFields from "./ProductStorefrontOptionsFields";
import ProductClassificationFields from "./ProductClassificationFields";
import ProductTechnicalOverviewFields, { emptyTechnicalOverview } from "./ProductTechnicalOverviewFields";
import ProductFeaturesField from "./ProductFeaturesField";
import ProductFeaturePointsFields, { emptyFeaturePoints } from "./ProductFeaturePointsFields";
import "./add-product.css";
import { imageSizeGuide } from "@/lib/imageSizeGuide";

function FieldBadge({ required }) {
  return (
    <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
      required ? "bg-[#e4f5d7] text-[#285e18]" : "bg-[#edf0eb] text-[#495347]"
    }`}>
      {required ? "Required" : "Optional"}
    </span>
  );
}

function FieldLabel({ htmlFor, required = false, children }) {
  return (
    <label htmlFor={htmlFor} className="admin-label flex flex-wrap items-center gap-x-2 gap-y-1">
      {children}
      <FieldBadge required={required} />
    </label>
  );
}

// The form as it opens; anything different is worth keeping as a draft.
const blankProduct = () => ({
  name: "", sku: "", shippingWeightGrams: "", description: "", longDescription: "",
  technicalOverview: emptyTechnicalOverview(), featurePoints: emptyFeaturePoints(),
  safetyBadges: [], application: [], industries: [], features: [], stockQuantity: "", category: "",
  status: "Published", attributes: [], price: "", costPrice: "", markup: "",
  hsnCode: "", gstPercent: "", batchNo: "", expiryDate: "",
  faqs: [], faqQuestion: "", faqAnswer: "",
});

const AddProductForm = ({ draftKey, draft, onDiscard }) => {
  const start = { ...blankProduct(), ...draft?.fields };
  const dispatch = useDispatch();

  const navigate = useNavigate();

  const [isSaving, setIsSaving] = useState(false);

  const user = useSelector((state) => state.user.user);
  const preview = user?.preview === true;
  const [addingCategory, setAddingCategory] = useState(false);
  const { categories, loading, error } = useSelector(
    (state) => state.categories
  );

  useEffect(() => {
    if (!preview) dispatch(getCategories("limit=0"));
  }, [dispatch, preview]);

  const [statusList, setStatusList] = useState([
    "Draft",
    "Published",
    "Unpublished",
    "Out of Stock",
    "Low Quantity",
  ]);

  const [name, setName] = useState(start.name);
  const [sku, setSku] = useState(start.sku);
  const [shippingWeightGrams, setShippingWeightGrams] = useState(start.shippingWeightGrams);
  const [description, setDescription] = useState(start.description);
  const [longDescription, setLongDescription] = useState(start.longDescription);
  const [technicalOverview, setTechnicalOverview] = useState(start.technicalOverview);
  const [featurePoints, setFeaturePoints] = useState(start.featurePoints);
  const [technicalImageFile, setTechnicalImageFile] = useState(draft?.technicalImageFile || null);
  const [safetyBadges, setSafetyBadges] = useState(start.safetyBadges);
  const [application, setApplication] = useState(start.application);
  const [industries, setIndustries] = useState(start.industries);
  const [features, setFeatures] = useState(start.features || []);
  const [stockQuantity, setStockQuantity] = useState(start.stockQuantity);
  const [category, setCategory] = useState(start.category);
  const [images, setImages] = useState(draft?.images || []);
  const [status, setStatus] = useState(start.status);
  const [attributes, setAttributes] = useState(start.attributes);
  const [price, setPrice] = useState(start.price);
  const [costPrice, setCostPrice] = useState(start.costPrice);
  const [markup, setMarkup] = useState(start.markup);
  const [offer, setOffer] = useState(0);

  // New fields: HSN Code, GST %, Batch No, Expiry Date
  const [hsnCode, setHsnCode] = useState(start.hsnCode);
  const [gstPercent, setGstPercent] = useState(start.gstPercent);
  const [batchNo, setBatchNo] = useState(start.batchNo);
  const [expiryDate, setExpiryDate] = useState(start.expiryDate);

  const [faqs, setFaqs] = useState(start.faqs);
  const [faqQuestion, setFaqQuestion] = useState(start.faqQuestion);
  const [faqAnswer, setFaqAnswer] = useState(start.faqAnswer);

  // Keep the draft up to date, and write it once more when leaving the page.
  const fields = {
    name, sku, shippingWeightGrams, description, longDescription, technicalOverview, featurePoints,
    safetyBadges, application, industries, features, stockQuantity, category, status, attributes, price,
    costPrice, markup, hsnCode, gstPercent, batchNo, expiryDate, faqs, faqQuestion, faqAnswer,
  };
  const changed = images.length > 0 || !!technicalImageFile
    || JSON.stringify(fields) !== JSON.stringify(blankProduct());
  const latest = useRef(null);
  latest.current = changed ? { fields, images, technicalImageFile } : null;
  const saved = useRef(false);
  const keepDraft = useRef(() => {});
  keepDraft.current = () => {
    if (saved.current) return;
    if (latest.current) writeDraft(draftKey, latest.current);
    else removeDraft(draftKey);
  };

  useEffect(() => {
    const timer = setTimeout(() => keepDraft.current(), 300);
    return () => clearTimeout(timer);
  }, [JSON.stringify(fields), images, technicalImageFile]);

  useEffect(() => {
    const flush = () => keepDraft.current();
    window.addEventListener("pagehide", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      flush();
    };
  }, []);

  const discardDraft = async () => {
    saved.current = true;
    await removeDraft(draftKey);
    onDiscard();
  };

  const addProductCategory = async (formData) => {
    const createdCategory = await dispatch(createNewCategory(formData)).unwrap();
    setCategory(createdCategory._id);
    setAddingCategory(false);
    toast.success("Category created and selected.");
  };

  const addFaq = (e) => {
    e?.preventDefault?.();
    const q = faqQuestion.trim();
    const a = faqAnswer.trim();
    if (!q || !a) return;
    setFaqs((prev) => [...prev, { question: q, answer: a }]);
    setFaqQuestion("");
    setFaqAnswer("");
  };

  const removeFaq = (indexToRemove) => {
    setFaqs((prev) => prev.filter((_, i) => i !== indexToRemove));
  };

  const updateFaq = (index, field, value) => {
    setFaqs((prev) => {
      const next = [...prev];
      const current = next[index] || { question: "", answer: "" };
      next[index] = { ...current, [field]: value };
      return next;
    });
  };

  const validate = () => {
    if (!name.trim()) return "Enter a product title.";
    if (!description.trim()) return "Enter a short description.";
    if (stockQuantity === "" || Number(stockQuantity) < 0) {
      return "Enter a stock quantity of zero or more.";
    }
    if (!images.length) return "Choose at least one product image.";
    if (Number(price) <= 0) return "Enter a selling price greater than zero.";
    if (costPrice && Number(costPrice) <= 0) return "Enter a cost price greater than zero.";
    if (!categories.some((item) => item._id === category)) return "Choose a product category.";
    return "";
  };

  const confirmSave = () => {
    const message = validate();
    if (message) {
      toast.error(message);
      return;
    }
    setShowConfirm(true);
  };

  const handleSave = async () => {
    if (preview || isSaving) return;
    const formData = new FormData();
    if (sku.trim()) formData.append("sku", sku.trim().toUpperCase());
    if (shippingWeightGrams) formData.append("shippingWeightGrams", shippingWeightGrams);
    formData.append("name", name);
    formData.append("description", description);
    formData.append("longDescription", longDescription);
    formData.append("technicalOverview", JSON.stringify(technicalOverview));
    formData.append("featurePoints", JSON.stringify(featurePoints));
    if (technicalImageFile) formData.append("technicalOverviewImage", technicalImageFile);
    formData.append("stockQuantity", stockQuantity);
    formData.append("attributes", JSON.stringify(attributes));
    formData.append("safetyBadges", JSON.stringify(safetyBadges));
    formData.append("application", JSON.stringify(application));
    formData.append("industries", JSON.stringify(industries));
    formData.append("features", JSON.stringify(features));
    formData.append("price", price);
    if (costPrice) {
      formData.append("costPrice", costPrice);
    }
    if (markup !== "" && markup !== null && markup !== undefined) {
      formData.append("markup", markup);
    }
    formData.append("category", category);
    // compute offer percentage from strike price (markup) and price
    const numericPrice = Number(price);
    const numericMarkup = Number(markup);
    let computedOffer = 0;
    if (!isNaN(numericPrice) && !isNaN(numericMarkup) && numericMarkup > 0) {
      computedOffer = Math.max(
        0,
        Math.round(((numericMarkup - numericPrice) / numericMarkup) * 100)
      );
    }
    formData.append("offer", computedOffer);
    formData.append("status", status.toLowerCase());

    // Append new fields: HSN Code, GST %, Batch No, Expiry Date
    if (hsnCode.trim()) {
      formData.append("hsnCode", hsnCode.trim());
    }
    if (gstPercent !== "" && gstPercent !== null && gstPercent !== undefined) {
      formData.append("gstPercent", gstPercent);
    }
    if (batchNo.trim()) {
      formData.append("batchNo", batchNo.trim());
    }
    if (expiryDate) {
      formData.append("expiryDate", expiryDate);
    }

    const [coverImage, ...galleryImages] = images;
    formData.append("imageURL", coverImage);
    for (const file of galleryImages) {
      formData.append("moreImageURL", file);
    }

    if (Array.isArray(faqs) && faqs.length > 0) {
      const cleanedFaqs = faqs
        .map((f) => ({
          question: (f?.question || "").trim(),
          answer: (f?.answer || "").trim(),
        }))
        .filter((f) => f.question && f.answer);
      if (cleanedFaqs.length > 0) {
        formData.append("faqs", JSON.stringify(cleanedFaqs));
      }
    }

    try {
      setIsSaving(true);
      await dispatch(createProduct(formData)).unwrap();
      saved.current = true;
      await removeDraft(draftKey);
      setShowConfirm(false);
      navigate("/admin/products", { state: { skipInitialFetch: true } });
    } catch (err) {
      const message =
        err?.message ||
        err?.error ||
        (typeof err === "string" ? err : "Failed to create product");
      toast.error(message);
      setIsSaving(false);
    }
  };

  const [attributeName, setAttributeName] = useState("");
  const [attributeValue, setAttributeValue] = useState("");
  const [attributeImageIndex, setAttributeImageIndex] = useState("1");
  const [attributeQuantity, setAttributeQuantity] = useState("");
  const [attributeHighlight, setAttributeHighlight] = useState(false);

  const attributeHandler = (e) => {
    e.preventDefault();
    if (attributeName.trim() === "" || attributeValue.trim() === "") {
      return;
    }
  
    const attribute = {
      name: attributeName,
      value: attributeValue,
      quantity: attributeQuantity,
      isHighlight: attributeHighlight,
      imageIndex: attributeImageIndex,
    };
    setAttributes([...attributes, attribute]);
    setAttributeHighlight(false);
    // setAttributeName("");
    setAttributeValue("");
    // setAttributeImageIndex("");
    setAttributeQuantity("");
  };

  const [showConfirm, setShowConfirm] = useState(false);

  const toggleConfirm = () => {
    setShowConfirm(!showConfirm);
  };

  return (
    <>
      {isSaving && (
        <div className="fixed inset-0 z-[60] bg-black/40 flex items-center justify-center">
          <JustLoading size={18} />
        </div>
      )}
      {/* Modal */}
      {showConfirm && (
        <ConfirmModal
          title="Confirm Save?"
          negativeAction={toggleConfirm}
          positiveAction={handleSave}
        />
      )}
      {/* Product add page */}
      <div className="ap-page p-5 w-full overflow-y-scroll text-sm">
        {/* Top Bar */}
  <div className="flex flex-col md:flex-row justify-between items-start md:items-center font-semibold gap-3 md:gap-0">
          <div>
            <h1 className="font-bold text-2xl">Add Products</h1>
            {/* Bread Crumbs */}
            <BreadCrumbs
              list={["Dashboard", "Products List", "Add Products"]}
            />
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              className="admin-button-fl w-full md:w-auto bg-gray-200 text-[#A53030]"
              onClick={() => navigate(-1)}
            >
              <AiOutlineClose />
              Cancel
            </button>
            <button
              className="admin-button-fl w-full md:w-auto bg-[#A53030] text-white"
              onClick={confirmSave}
              disabled={preview || isSaving || loading || !!error || !categories.length || addingCategory}
            >
              <AiOutlineSave />
              Save
            </button>
          </div>
        </div>
        {preview && (
          <p className="admin-div">
            Admin sign-in is required to save products.{" "}
            <Link className="underline" to="/admin/login?redirect=%2Fadmin%2Fproducts%2Fadd">Sign in to admin</Link>
          </p>
        )}
        {changed && (
          <p className="admin-div flex flex-wrap items-center justify-between gap-2" role="status">
            <span>Your details are kept as a draft on this device until you save the product.</span>
            <button type="button" className="font-semibold underline" onClick={discardDraft}>Discard draft</button>
          </p>
        )}
        <details className="ap-section" open>
          <summary className="ap-section-summary">
            <span><strong>1. Required product information</strong><small>Needed to publish a product</small></span>
            <span className="ap-section-state">Open</span>
          </summary>
          <div className="ap-section-body">
          <div className="grid gap-x-5 lg:grid-cols-2">
            <div className="admin-div">
              <h3 className="font-bold">Product Information</h3>
              <FieldLabel htmlFor="add-product-title" required>Title</FieldLabel>
              <input
                id="add-product-title"
                type="text"
                required
                placeholder="Type product name here"
                className="admin-input"
                value={name}
                onChange={(e) => setName(e.target.value)}
              />
              <FieldLabel htmlFor="description" required>Short description (max 125 characters)</FieldLabel>
              <textarea
                name="description"
                id="description"
                required
                className="admin-input h-24"
                maxLength={125}
                placeholder="Type short product description here..."
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              ></textarea>
            </div>
            <div className="admin-div">
              <h3 className="font-bold">Category, Pricing &amp; Stock</h3>
              <div className="flex flex-wrap items-center justify-between gap-x-3">
                <FieldLabel htmlFor="categories" required>Product Category</FieldLabel>
                {(preview || canAddCategory(user)) && (
                  <button
                    type="button"
                    className="mt-2 inline-flex items-center gap-1 px-2 py-1 font-semibold text-[#285e18] hover:bg-[#e4f5d7]"
                    aria-expanded={addingCategory}
                    onClick={() => setAddingCategory(true)}
                    disabled={loading || addingCategory}
                  >
                    <AiOutlinePlus aria-hidden="true" />
                    Add category
                  </button>
                )}
              </div>
              <select
                name="categories"
                id="categories"
                required
                className="admin-input"
                value={category}
                disabled={preview || loading || !!error || !categories.length}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">{loading ? "Loading categories…" : "Choose a category"}</option>
                {categories.map((cat) => (
                  <option key={cat._id} value={cat._id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {!preview && error && (
                <div role="alert" className="mt-2 text-[#495347]">
                  <p>Could not load categories. {error}</p>
                  <button type="button" className="underline" disabled={addingCategory} onClick={() => dispatch(getCategories("limit=0"))}>Retry</button>
                </div>
              )}
              {!preview && !loading && !error && categories.length === 0 && (
                <p className="mt-2 text-[#495347]">A product category is needed before saving.</p>
              )}
              {addingCategory && (
                <div className="my-3 rounded-lg border border-[#d6dfd0] p-3">
                  <CategoryForm
                    onSave={addProductCategory}
                    onCancel={() => setAddingCategory(false)}
                    readOnly={!canAddCategory(user)}
                  />
                </div>
              )}
              <div className="grid gap-x-4 xl:grid-cols-2">
                <div>
                  <FieldLabel htmlFor="add-product-price" required>Selling Price</FieldLabel>
                  <input
                    id="add-product-price"
                    type="number"
                    required
                    placeholder="Type product selling price here"
                    className="admin-input"
                    value={price}
                    onChange={(e) => setPrice(e.target.value)}
                  />
                </div>
                <div>
                  <FieldLabel htmlFor="add-product-quantity" required>Stock quantity</FieldLabel>
                  <input
                    id="add-product-quantity"
                    type="number"
                    min="0"
                    required
                    placeholder="Type product quantity here"
                    className="admin-input"
                    value={stockQuantity}
                    onChange={(e) => setStockQuantity(e.target.value)}
                  />
           </div>
           </div>
          </div>
          <div className="admin-div">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="font-bold">Product Images</h3>
              <FieldBadge required />
            </div>
            <p id="add-product-images-help" className="mb-3 mt-2 text-[#495347]">
              Add at least one image. Select several at once or add them in batches. The first image is the cover by default.
              <span className="mt-1 block text-xs font-semibold">{imageSizeGuide.product}</span>
            </p>
            <CustomFileInput initialFiles={images} onChange={setImages} showCover describedBy="add-product-images-help" />
          </div>
          </div>
          </div>
        </details>

        <details className="ap-section" open={draft ? true : undefined}>
          <summary className="ap-section-summary">
            <span><strong>2. Additional product details</strong><small>Specifications, options, FAQs, pricing and tax</small></span>
            <span className="ap-section-state">Optional</span>
          </summary>
          <div className="ap-section-body">
          <div className="grid gap-x-5 lg:grid-cols-2">
            <div>
              <div className="admin-div">
                <h3 className="font-bold">Additional Product Information</h3>
                <FieldLabel htmlFor="add-product-sku">SKU / Product code</FieldLabel>
                <input
                  id="add-product-sku"
                  type="text"
                  placeholder="e.g. PB-SAF-001"
                  className="admin-input"
                  maxLength={80}
                  value={sku}
                  onChange={(e) => setSku(e.target.value.toUpperCase())}
                />
                <FieldLabel htmlFor="longDescription">Additional Description (Long)</FieldLabel>
                <textarea
                  name="longDescription"
                  id="longDescription"
                  className="admin-input h-36"
                  placeholder="Type detailed product description here..."
                  value={longDescription}
                  onChange={(e) => setLongDescription(e.target.value)}
                ></textarea>
              </div>
              <ProductTechnicalOverviewFields value={technicalOverview} onChange={setTechnicalOverview} imageFile={technicalImageFile} onImageChange={setTechnicalImageFile} />
              <ProductFeaturePointsFields value={featurePoints} onChange={setFeaturePoints} />
              <ProductFeaturesField value={features} onChange={setFeatures} />
              <ProductStorefrontOptionsFields
                attributes={attributes}
                onAttributesChange={setAttributes}
                safetyBadges={safetyBadges}
                onSafetyBadgesChange={setSafetyBadges}
              />
              <ProductClassificationFields
                application={application}
                industries={industries}
                onApplicationChange={setApplication}
                onIndustriesChange={setIndustries}
              />
              {/* FAQs */}
              <div className="admin-div">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <h3 className="font-bold">Product FAQs</h3>
                  <FieldBadge />
                </div>
                <p className="text-xs text-gray-500 mb-4">
                  Leave this section blank if the product has no FAQs.
                </p>

                <form className="flex flex-col gap-3" onSubmit={addFaq}>
                  <div>
                    <p className="admin-label">Question</p>
                    <input
                      type="text"
                      placeholder="Type FAQ question"
                      className="admin-input"
                      value={faqQuestion}
                      onChange={(e) => setFaqQuestion(e.target.value)}
                    />
                  </div>

                  <div>
                    <p className="admin-label">Answer</p>
                    <textarea
                      placeholder="Type FAQ answer"
                      className="admin-input h-24"
                      value={faqAnswer}
                      onChange={(e) => setFaqAnswer(e.target.value)}
                    />
                  </div>

                  <button
                    type="submit"
                    className="admin-button-fl w-full lg:w-auto bg-black text-white"
                  >
                    Add FAQ
                  </button>
                </form>

                {faqs.length > 0 && (
                  <div className="border mt-5 rounded-lg">
                    {faqs.map((f, index) => (
                      <div
                        key={index}
                        className={`px-3 py-2 ${index % 2 === 0 ? "bg-gray-100" : "bg-white"}`}
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0">
                            <p className="admin-label">Question</p>
                            <input
                              type="text"
                              className="admin-input"
                              value={f?.question || ""}
                              onChange={(e) => updateFaq(index, "question", e.target.value)}
                            />
                            <p className="admin-label mt-2">Answer</p>
                            <textarea
                              className="admin-input h-24"
                              value={f?.answer || ""}
                              onChange={(e) => updateFaq(index, "answer", e.target.value)}
                            />
                          </div>
                          <button
                            type="button"
                            className="text-xs text-[#A53030] shrink-0 mt-6"
                            onClick={() => removeFaq(index)}
                          >
                            Remove
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
              {/* Attributes */}
              {/* <div className="admin-div">
                <h1 className="font-bold mb-2">Product Attributes</h1>
                <form
                  className="flex flex-col lg:flex-row items-center gap-3"
                  onSubmit={attributeHandler}
                >
                  <input
                    type="text"
                    className="admin-input-no-m w-full"
                    placeholder="Name"
                    value={attributeName}
                    onChange={(e) => setAttributeName(e.target.value)}
                  />
                  <input
                    type="text"
                    className="admin-input-no-m w-full"
                    placeholder="Value"
                    value={attributeValue}
                    onChange={(e) => setAttributeValue(e.target.value)}
                  />
                  <input
                    type="text"
                    className="admin-input-no-m w-full"
                    placeholder="Image Index"
                    value={attributeImageIndex}
                    onChange={(e) => setAttributeImageIndex(e.target.value)}
                  />
                  <input
                    type="text"
                    className="admin-input-no-m w-full"
                    placeholder="Quantity"
                    value={attributeQuantity}
                    onChange={(e) => setAttributeQuantity(e.target.value)}
                  />
                  <div className="admin-input-no-m w-full lg:w-auto shrink-0">
                    <input
                      type="checkbox"
                      checked={attributeHighlight}
                      onChange={() => setAttributeHighlight(!attributeHighlight)}
                    />{" "}
                    Highlight
                  </div>
                  <input
                    type="submit"
                    className="admin-button-fl w-full lg:w-auto bg-[#A53030] text-white cursor-pointer"
                    value="Add"
                  />
                </form>
                <div className="border mt-5 rounded-lg">
                  {attributes.map((at, index) => {
                    return (
                      <div
                        key={index}
                        className={`flex px-2 py-1 ${
                          index % 2 === 0 && "bg-gray-200"
                        }`}
                      >
                        <p className="w-2/6">{at.name}</p>
                        <p className="w-3/6">{at.value}</p>
                        <p className="w-3/6">{at.imageIndex}</p>
                        <p className="w-3/6">{at.quantity}</p>
                        <p className="w-1/6">
                          {at.isHighlight ? "Highlighted" : ""}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div> */}
            </div>
            <div>
              <div className="admin-div">
                <h3 className="font-bold">Additional Pricing &amp; Shipping</h3>
                <FieldLabel htmlFor="add-product-cost">Cost Price</FieldLabel>
                <input
                  id="add-product-cost"
                  type="number"
                  placeholder="Type actual cost price here"
                  className="admin-input"
                  value={costPrice}
                  onChange={(e) => setCostPrice(e.target.value)}
                />
                <FieldLabel htmlFor="add-product-strike">Strike Price (MRP)</FieldLabel>
                <input
                  id="add-product-strike"
                  type="number"
                  placeholder="Type product strike price (MRP) here"
                  className="admin-input"
                  value={markup}
                  onChange={(e) => setMarkup(e.target.value)}
                />
                <FieldLabel htmlFor="add-product-weight">Shipping weight per unit (g)</FieldLabel>
                <input id="add-product-weight" className="admin-input" type="number" min="1" max="100000" step="1"
                  placeholder="Use store default" value={shippingWeightGrams} onChange={event => setShippingWeightGrams(event.target.value)} />
              </div>
              {/* Tax & Batch Information */}
              <div className="admin-div">
                <h3 className="font-bold">Tax &amp; Batch Information</h3>
                <FieldLabel htmlFor="add-product-hsn">HSN Code</FieldLabel>
                <input
                  id="add-product-hsn"
                  type="text"
                  placeholder="Enter HSN code"
                  className="admin-input"
                  value={hsnCode}
                  onChange={(e) => setHsnCode(e.target.value)}
                />
                <FieldLabel htmlFor="add-product-gst">GST %</FieldLabel>
                <input
                  id="add-product-gst"
                  type="number"
                  placeholder="Enter GST percentage"
                  className="admin-input"
                  min="0"
                  max="100"
                  value={gstPercent}
                  onChange={(e) => setGstPercent(e.target.value)}
                />
                <FieldLabel htmlFor="add-product-batch">Batch No</FieldLabel>
                <input
                  id="add-product-batch"
                  type="text"
                  placeholder="Enter batch number"
                  className="admin-input"
                  value={batchNo}
                  onChange={(e) => setBatchNo(e.target.value)}
                />
                <FieldLabel htmlFor="add-product-expiry">Expiry Date</FieldLabel>
                <input
                  id="add-product-expiry"
                  type="date"
                  className="admin-input"
                  value={expiryDate}
                  onChange={(e) => setExpiryDate(e.target.value)}
                />
              </div>
              <div className="admin-div">
                <h3 className="font-bold">Product Status</h3>
                <FieldLabel htmlFor="status">Status (defaults to Published)</FieldLabel>
                <select
                  name="status"
                  id="status"
                  className="admin-input"
                  value={status}
                  onChange={(e) => setStatus(e.target.value)}
                >
                  {statusList.map((st, index) => (
                    <option key={index} value={st}>
                      {st}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
          </div>
        </details>
      </div>
    </>
  );
};

// Waits for any saved draft before showing the form.
const AddProducts = () => {
  const userId = useSelector((state) => state.user.user?._id);
  const draftKey = `add-product:${userId || "preview"}`;
  const [loaded, setLoaded] = useState(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let active = true;
    readDraft(draftKey).then((draft) => { if (active) setLoaded({ key: draftKey, draft }); });
    return () => { active = false; };
  }, [draftKey]);

  if (loaded?.key !== draftKey) return <p role="status" className="p-5">Loading…</p>;

  return (
    <AddProductForm
      key={`${draftKey}:${version}`}
      draftKey={draftKey}
      draft={loaded.draft}
      onDiscard={() => {
        setLoaded({ key: draftKey });
        setVersion((current) => current + 1);
      }}
    />
  );
};

export default AddProducts;
