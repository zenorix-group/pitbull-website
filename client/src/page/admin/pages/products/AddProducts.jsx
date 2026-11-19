import React, { useEffect, useState } from "react";
import { AiOutlineSave, AiOutlineClose } from "react-icons/ai";
import { useNavigate } from "react-router-dom";
import CustomFileInput from "../../Components/CustomFileInput";
import { useDispatch, useSelector } from "react-redux";
import { createProduct } from "../../../../redux/actions/admin/productActions";
import CustomSingleFileInput from "../../Components/CustomSingleFileInput";
import ConfirmModal from "../../../../components/ConfirmModal";
import BreadCrumbs from "../../Components/BreadCrumbs";
import toast from "react-hot-toast";
import { getCategories } from "../../../../redux/actions/admin/categoriesAction";
import JustLoading from "../../../../components/JustLoading";

const AddProducts = () => {
  const dispatch = useDispatch();

  const navigate = useNavigate();

  const [isSaving, setIsSaving] = useState(false);

  const { categories, loading, error } = useSelector(
    (state) => state.categories
  );

  useEffect(() => {
    dispatch(getCategories());
  }, []);

  const [statusList, setStatusList] = useState([
    "Draft",
    "Published",
    "Unpublished",
    "Out of Stock",
    "Low Quantity",
  ]);

  const [name, setName] = useState("");
  const [sku, setSku] = useState("");
  const [shippingWeightGrams, setShippingWeightGrams] = useState("");
  const [description, setDescription] = useState("");
  const [longDescription, setLongDescription] = useState("");
  const [stockQuantity, setStockQuantity] = useState("");
  const [category, setCategory] = useState();
  const [imageURL, setImageURL] = useState(null);
  const [status, setStatus] = useState("Published");
  const [attributes, setAttributes] = useState([]);
  const [price, setPrice] = useState("");
  const [costPrice, setCostPrice] = useState("");
  const [markup, setMarkup] = useState("");
  const [moreImageURL, setMoreImageURL] = useState([]);
  const [offer, setOffer] = useState(0);

  // New fields: HSN Code, GST %, Batch No, Expiry Date
  const [hsnCode, setHsnCode] = useState("");
  const [gstPercent, setGstPercent] = useState("");
  const [batchNo, setBatchNo] = useState("");
  const [expiryDate, setExpiryDate] = useState("");

  const [faqs, setFaqs] = useState([]);
  const [faqQuestion, setFaqQuestion] = useState("");
  const [faqAnswer, setFaqAnswer] = useState("");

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

  const handleSingleImageInput = (img) => {
    setImageURL(img);
  };

  const handleMultipleImageInput = (files) => {
    setMoreImageURL(files);
  };

  const handleSave = async () => {
    var newStockQuantity = stockQuantity;
    if (stockQuantity <= 0) {
      newStockQuantity = 100;
      // toast.error("Quantity Should be greater than 0");
      // return;
    }
    if (price <= 0) {
      toast.error("Price Should be greater than 0");
      return;
    }
    if (costPrice && costPrice <= 0) {
      toast.error("Cost Price Should be greater than 0");
      return;
    }
    // Validate that at least one image is uploaded
    if (!imageURL && (!moreImageURL || moreImageURL.length === 0)) {
      toast.error("Please upload at least one product image");
      return;
    }
    // if (markup <= 0) {
    //   toast.error("Markup Should be greater than 0");
    //   return;
    // }

    const formData = new FormData();
    if (sku.trim()) formData.append("sku", sku.trim().toUpperCase());
    if (shippingWeightGrams) formData.append("shippingWeightGrams", shippingWeightGrams);
    formData.append("name", name);
    formData.append("description", description);
    formData.append("longDescription", longDescription);
    formData.append("stockQuantity", newStockQuantity);
    formData.append("attributes", JSON.stringify(attributes));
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

    // Only append imageURL if a file is selected
    if (imageURL && imageURL instanceof File) {
      formData.append("imageURL", imageURL);
    }

    // Append multiple images
    if (moreImageURL && moreImageURL.length > 0) {
      for (const file of moreImageURL) {
        formData.append("moreImageURL", file);
      }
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
      <div className="p-5 w-full overflow-y-scroll text-sm">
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
              onClick={toggleConfirm}
              disabled={isSaving}
            >
              <AiOutlineSave />
              Save
            </button>
          </div>
        </div>
        {/* Product Section */}
        <div className="lg:flex ">
          {/* Product Information */}
          <div className="lg:w-4/6 lg:mr-5">
            <div className="admin-div lg:flex gap-5">
              <div className="lg:w-1/3 mb-3 lg:mb-0">
                <h1 className="font-bold mb-3">Product Thumbnail</h1>
                <CustomSingleFileInput onChange={handleSingleImageInput} />
              </div>
              <div className="lg:w-2/3">
                <h1 className="font-bold">Product Information</h1>
                <p className="admin-label">Title</p>
                <input
                  type="text"
                  placeholder="Type product name here"
                  className="admin-input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                />
                <p className="admin-label">SKU / Product code</p>
                <input
                  type="text"
                  placeholder="e.g. PB-SAF-001"
                  className="admin-input"
                  maxLength={80}
                  value={sku}
                  onChange={(e) => setSku(e.target.value.toUpperCase())}
                />
                <p className="admin-label">Description (Short, max 125 chars)</p>
                <textarea
                  name="description"
                  id="description"
                  className="admin-input h-24"
                  maxLength={125}
                  placeholder="Type short product description here..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                ></textarea>
                <p className="admin-label mt-4">Additional Description (Long)</p>
                <textarea
                  name="longDescription"
                  id="longDescription"
                  className="admin-input h-36"
                  placeholder="Type detailed product description here..."
                  value={longDescription}
                  onChange={(e) => setLongDescription(e.target.value)}
                ></textarea>
                <p className="admin-label">Quantity</p>
                <input
                  type="number"
                  placeholder="Type product quantity here"
                  className="admin-input"
                  value={stockQuantity}
                  onChange={(e) => setStockQuantity(e.target.value)}
                />
              </div>
            </div>
            {/* Image Uploading */}
            <div className="admin-div">
              <h1 className="font-bold">Product Images</h1>
              <p className="admin-label my-2">Drop Here</p>
              <CustomFileInput onChange={handleMultipleImageInput} />
            </div>

            {/* FAQs */}
            <div className="admin-div">
              <h1 className="font-bold mb-2">Product FAQs</h1>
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
          {/* Pricing */}
          <div className="lg:w-2/6">
            <div className="admin-div">
              <h1 className="font-bold">Product Pricing</h1>
              <label className="admin-label" htmlFor="add-product-weight">Shipping weight per unit (g)</label>
              <input id="add-product-weight" className="admin-input" type="number" min="1" max="100000" step="1"
                placeholder="Use store default" value={shippingWeightGrams} onChange={event => setShippingWeightGrams(event.target.value)} />
              <p className="admin-label">Selling Price</p>
              <input
                type="number"
                placeholder="Type product selling price here"
                className="admin-input"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
              />
              <p className="admin-label">Cost Price</p>
              <input
                type="number"
                placeholder="Type actual cost price here"
                className="admin-input"
                value={costPrice}
                onChange={(e) => setCostPrice(e.target.value)}
              />
              <p className="admin-label">Strike Price (MRP)</p>
              <input
                type="number"
                placeholder="Type product strike price (MRP) here"
                className="admin-input"
                value={markup}
                onChange={(e) => setMarkup(e.target.value)}
              />
            </div>
            {/* Tax & Batch Information */}
            <div className="admin-div">
              <h1 className="font-bold">Tax & Batch Information</h1>
              <p className="admin-label">HSN Code</p>
              <input
                type="text"
                placeholder="Enter HSN code"
                className="admin-input"
                value={hsnCode}
                onChange={(e) => setHsnCode(e.target.value)}
              />
              <p className="admin-label">GST %</p>
              <input
                type="number"
                placeholder="Enter GST percentage"
                className="admin-input"
                min="0"
                max="100"
                value={gstPercent}
                onChange={(e) => setGstPercent(e.target.value)}
              />
              <p className="admin-label">Batch No</p>
              <input
                type="text"
                placeholder="Enter batch number"
                className="admin-input"
                value={batchNo}
                onChange={(e) => setBatchNo(e.target.value)}
              />
              <p className="admin-label">Expiry Date</p>
              <input
                type="date"
                className="admin-input"
                value={expiryDate}
                onChange={(e) => setExpiryDate(e.target.value)}
              />
            </div>
            <div className="admin-div">
              <h1 className="font-bold">Category</h1>
              <p className="admin-label">Product Category</p>
              <select
                name="categories"
                id="categories"
                className="admin-input"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
              >
                <option value="">Choose a category</option>
                {categories.map((cat, index) => (
                  <option key={index} value={cat._id}>
                    {cat.name}
                  </option>
                ))}
              </select>
            </div>
            <div className="admin-div">
              <h1 className="font-bold">Product Status</h1>
              <p className="admin-label">Status</p>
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
    </>
  );
};

export default AddProducts;
