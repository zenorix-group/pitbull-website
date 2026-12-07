import React, { useEffect, useState } from "react";
import { AiOutlineSave, AiOutlineClose, AiOutlineDelete } from "react-icons/ai";
import { useNavigate, useParams } from "react-router-dom";
import CustomFileInput from "../../Components/CustomFileInput";
import { useDispatch, useSelector } from "react-redux";
import { updateProduct } from "../../../../redux/actions/admin/productActions";
import CustomSingleFileInput from "../../Components/CustomSingleFileInput";
import ConfirmModal from "../../../../components/ConfirmModal";
import axios from "axios";
import BreadCrumbs from "../../Components/BreadCrumbs";
import { getCategories } from "../../../../redux/actions/admin/categoriesAction";
import { URL } from "@common/api";
import { getImageUrl } from "@/Common/functions";
import toast from "react-hot-toast";
import ProductStorefrontOptionsFields from "./ProductStorefrontOptionsFields";
import ProductTechnicalOverviewFields, { emptyTechnicalOverview } from "./ProductTechnicalOverviewFields";
import ProductFeaturePointsFields, { emptyFeaturePoints } from "./ProductFeaturePointsFields";
import { imageSizeGuide } from "@/lib/imageSizeGuide";

const EditProduct = () => {
  const dispatch = useDispatch();
  const { id } = useParams();
  const navigate = useNavigate();
  const { categories, loading, error } = useSelector(
    (state) => state.categories
  );

  useEffect(() => {
    dispatch(getCategories());
  }, []);

  const [statusList, setStatusList] = useState([
    "draft",
    "published",
    "unpublished",
    "out of stock",
    "low quantity",
  ]);

  const [duplicateFetchData, setDuplicateFetchData] = useState({});
  const [fetchedData, setFetchedData] = useState({
    sku: "",
    shippingWeightGrams: "",
    name: "",
    description: "",
    longDescription: "",
    stockQuantity: 0,
    category: "",
    imageURL: "",
    status: "",
    attributes: [],
    safetyBadges: [],
    price: "",
    markup: "",
    moreImageURL: [],
    offer: "",
    faqs: [],
    hsnCode: "",
    gstPercent: "",
    batchNo: "",
    expiryDate: "",
    technicalOverview: emptyTechnicalOverview(),
    featurePoints: emptyFeaturePoints(),
  });

  const [faqQuestion, setFaqQuestion] = useState("");
  const [faqAnswer, setFaqAnswer] = useState("");

  const addFaq = (e) => {
    e?.preventDefault?.();
    const q = faqQuestion.trim();
    const a = faqAnswer.trim();
    if (!q || !a) return;
    setFetchedData((prev) => ({
      ...prev,
      faqs: [...(Array.isArray(prev.faqs) ? prev.faqs : []), { question: q, answer: a }],
    }));
    setFaqQuestion("");
    setFaqAnswer("");
  };

  const updateFaq = (index, field, value) => {
    setFetchedData((prev) => {
      const nextFaqs = Array.isArray(prev.faqs) ? [...prev.faqs] : [];
      const current = nextFaqs[index] || { question: "", answer: "" };
      nextFaqs[index] = { ...current, [field]: value };
      return { ...prev, faqs: nextFaqs };
    });
  };

  const removeFaq = (indexToRemove) => {
    setFetchedData((prev) => ({
      ...prev,
      faqs: (Array.isArray(prev.faqs) ? prev.faqs : []).filter((_, i) => i !== indexToRemove),
    }));
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFetchedData({
      ...fetchedData,
      [name]: value,
    });
  };

  const handleAttributeChange = (index, attributeName, value) => {
    setFetchedData((prevData) => {
      const updatedAttributes = [...prevData.attributes];
      updatedAttributes[index] = {
        ...updatedAttributes[index],
        [attributeName]: value,
      };
      return {
        ...prevData,
        attributes: updatedAttributes,
      };
    });
  };

  const handleDeleteAttribute = (index) => {
    setFetchedData((prevData) => {
      const updatedAttributes = [...prevData.attributes];
      updatedAttributes.splice(index, 1);
      return {
        ...prevData,
        attributes: updatedAttributes,
      };
    });
  };

  useEffect(() => {
    const getProductDetails = async () => {
      if (!id) {
        console.warn("EditProduct: missing product id in route params");
        // Redirect back to products list when id is not present
        navigate("/admin/products");
        return;
      }

      try {
        const { data } = await axios.get(`${URL}/admin/product/${id}`, {
          withCredentials: true,
        });

        setFetchedData({ ...data.product, safetyBadges: Array.isArray(data.product.safetyBadges) ? data.product.safetyBadges : [], featurePoints: Array.isArray(data.product.featurePoints) ? data.product.featurePoints : emptyFeaturePoints(), technicalOverview: { ...emptyTechnicalOverview(), ...(data.product.technicalOverview || {}) } });
        setDuplicateFetchData({ ...data.product });
      } catch (error) {
        console.error("Failed fetching product details:", error);
        // On error (404 / network), navigate back to product list
        navigate("/admin/products");
      }
    };

    getProductDetails();
  }, [id]);

  // Auto-compute offer percentage based on strike price (markup) vs current price
  useEffect(() => {
    setFetchedData((prev) => {
      const p = Number(prev.price);
      const m = Number(prev.markup);
      if (!isNaN(p) && !isNaN(m) && m > 0) {
        const off = Math.max(0, Math.round(((m - p) / m) * 100));
        if (prev.offer !== off) return { ...prev, offer: off };
      } else if (prev.offer !== 0) {
        return { ...prev, offer: 0 };
      }
      return prev;
    });
  }, [fetchedData.price, fetchedData.markup]);

  const [newThumb, setNewThumb] = useState("");
  const handleSingleImageInput = (img) => {
    setNewThumb(img);
  };

  const [newMoreImage, setNewMoreImage] = useState([]);
  const [technicalImageFile, setTechnicalImageFile] = useState(null);
  const handleMultipleImageInput = (files) => {
    setNewMoreImage(files);
  };

  const handleSave = () => {
    const formData = new FormData();

    for (const key in fetchedData) {
      if (duplicateFetchData[key] !== fetchedData[key]) {
        if (key === "attributes") {
          formData.append("attributes", JSON.stringify(fetchedData.attributes));
        } else if (key === "technicalOverview" || key === "safetyBadges" || key === "featurePoints") {
          // These structured fields are serialized once below.
        } else if (key === "moreImageURL") {
          // Append existing images first
          fetchedData[key].forEach((item) => {
            formData.append("moreImageURL", item);
          });
        } else if (key === "longDescription") {
          // Ensure longDescription is submitted even if empty string
          formData.append("longDescription", fetchedData.longDescription || "");
        } else {
          formData.append(key, fetchedData[key]);
        }
      }
    }

    // Add new images to formData
    if (newMoreImage.length > 0) {
      for (const file of newMoreImage) {
        formData.append("moreImageURL", file); // Append new images
      }
    }

    if (newThumb) {
      formData.append("imageURL", newThumb);
    }
    if (technicalImageFile) {
      formData.append("technicalOverviewImage", technicalImageFile);
    }

    // Ensure offer reflects markup (strike) vs price
    const p = Number(fetchedData.price);
    const m = Number(fetchedData.markup);
    let computedOffer = 0;
    if (!isNaN(p) && !isNaN(m) && m > 0) {
      computedOffer = Math.max(0, Math.round(((m - p) / m) * 100));
    }
    formData.append("offer", computedOffer);

    // FAQs (always send; allows clearing to empty)
    const cleanedFaqs = (Array.isArray(fetchedData.faqs) ? fetchedData.faqs : [])
      .map((f) => ({
        question: (f?.question || "").toString().trim(),
        answer: (f?.answer || "").toString().trim(),
      }))
      .filter((f) => f.question && f.answer);
    formData.append("faqs", JSON.stringify(cleanedFaqs));
    formData.append("technicalOverview", JSON.stringify({ ...emptyTechnicalOverview(), ...(fetchedData.technicalOverview || {}) }));
    formData.append("safetyBadges", JSON.stringify(Array.isArray(fetchedData.safetyBadges) ? fetchedData.safetyBadges : []));
    formData.append("featurePoints", JSON.stringify(Array.isArray(fetchedData.featurePoints) ? fetchedData.featurePoints : []));

    dispatch(updateProduct({ id: id, formData: formData }));
    navigate(-1);
  };

  const [attributeName, setAttributeName] = useState("");
  const [attributeValue, setAttributeValue] = useState("");
  const [attributeImageIndex, setAttributeImageIndex] = useState("");
  const [attributeQuantity, setAttributeQuantity] = useState("");
  const [attributeHighlight, setAttributeHighlight] = useState(false);

  const attributeHandler = (e) => {
    e.preventDefault();
    if (attributeName.trim() === "" || attributeValue.trim() === "") {
      return;
    }
    if (attributeQuantity.trim() == "" || attributeImageIndex.trim() == "") {
      setAttributeImageIndex("1");
      setAttributeQuantity("0");
    }
    const attribute = {
      name: attributeName,
      value: attributeValue,
      imageIndex: attributeImageIndex,
      quantity: attributeQuantity,
      isHighlight: attributeHighlight,
    };
    setFetchedData((prevData) => ({
      ...prevData,
      attributes: [...prevData.attributes, attribute],
    }));
    setAttributeHighlight(false);
    setAttributeName("");
    setAttributeValue("");
    setAttributeQuantity("");
    setAttributeImageIndex(""); // Reset the index
  };

  const [showConfirm, setShowConfirm] = useState(false);

  const toggleConfirm = () => {
    // if (fetchedData.offer && fetchedData.offer < 1) {
    //   toast.error("Offer can't go below 1");
    //   return;
    // }
    // if (fetchedData.offer && fetchedData.offer > 100) {
    //   toast.error("Offer can't exceed 100");
    //   return;
    // }
    setShowConfirm(!showConfirm);
  };

  const deleteOneProductImage = (index) => {
    const updatedImages = [...fetchedData.moreImageURL];
    updatedImages.splice(index, 1);
    setFetchedData((prevData) => ({
      ...prevData,
      ["moreImageURL"]: updatedImages,
    }));
  };

  return (
    <>
      {/* Modal */}
      {showConfirm && (
        <ConfirmModal
          title="Confirm Save?"
          negativeAction={toggleConfirm}
          positiveAction={handleSave}
        />
      )}
      {/* Product edit page */}
      <div className="p-5 w-full overflow-y-scroll text-sm">
        {/* Top Bar */}
  <div className="flex flex-col md:flex-row justify-between items-start md:items-center font-semibold gap-3 md:gap-0">
          <div>
            <h1 className="font-bold text-2xl">Edit Products</h1>
            {/* Bread Crumbs */}
            <BreadCrumbs
              list={["Dashboard", "Category List", "Edit Products"]}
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
            >
              <AiOutlineSave />
              Update
            </button>
          </div>
        </div>
        {/* Product Section */}
        <div className="lg:flex ">
          {/* Product Information */}
          <div className="lg:w-4/6 lg:mr-5">
            <div className="admin-div lg:flex gap-5">
              <div className="lg:w-1/3 mb-3 lg:mb-0">
                <h1 className="font-bold mb-1">Product Thumbnail</h1>
                <p className="mb-3 text-xs text-[#495347]">{imageSizeGuide.product}</p>
                {fetchedData.imageURL ? (
                  <div className="bg-gray-100 py-5 rounded-lg text-center border-dashed border-2">
                    <div className="h-56">
                      <img
                        src={getImageUrl(fetchedData.imageURL, URL)}
                        alt="im"
                        className="h-full w-full object-contain"
                      />
                    </div>
                    <button
                      className="mt-4 bg-[#A53030] text-white font-bold py-2 px-4 rounded"
                      onClick={() =>
                        setFetchedData({
                          ...fetchedData,
                          ["imageURL"]: "",
                        })
                      }
                    >
                      Delete
                    </button>
                  </div>
                ) : (
                  <CustomSingleFileInput onChange={handleSingleImageInput} />
                )}
              </div>
              <div className="lg:w-2/3">
                <h1 className="font-bold">Product Information</h1>
                <p className="admin-label">Title</p>
                <input
                  type="text"
                  placeholder="Type product name here"
                  className="admin-input"
                  name="name"
                  value={fetchedData.name || ""}
                  onChange={handleInputChange}
                />
                <p className="admin-label">SKU / Product code</p>
                <input
                  type="text"
                  placeholder="e.g. PB-SAF-001"
                  className="admin-input"
                  name="sku"
                  maxLength={80}
                  value={fetchedData.sku || ""}
                  onChange={(event) => setFetchedData((current) => ({ ...current, sku: event.target.value.toUpperCase() }))}
                />
                <p className="admin-label">Description (Short, max 125 chars)</p>
                <textarea
                  name="description"
                  id="description"
                  className="admin-input h-24"
                  maxLength={125}
                  placeholder="Type short product description here..."
                  value={fetchedData.description || ""}
                  onChange={handleInputChange}
                ></textarea>
                <p className="admin-label mt-4">Additional Description (Long)</p>
                <textarea
                  name="longDescription"
                  id="longDescription"
                  className="admin-input h-36"
                  placeholder="Type detailed product description here..."
                  value={fetchedData.longDescription || ""}
                  onChange={handleInputChange}
                ></textarea>
                <p className="admin-label">Quantity</p>
                <input
                  type="number"
                  name="stockQuantity"
                  placeholder="Type product quantity here"
                  className="admin-input"
                  value={fetchedData.stockQuantity || ""}
                  onChange={handleInputChange}
                />
              </div>
            </div>
            {/* Image Uploading */}
            <div className="admin-div">
              <h1 className="font-bold">Product Images</h1>
              <p className="mb-3 text-xs text-[#495347]">{imageSizeGuide.product}</p>
              {fetchedData.moreImageURL &&
              fetchedData.moreImageURL.length > 0 ? (
                <div className="bg-gray-100 py-5 rounded-lg text-center border-dashed border-2">
                  <div className="flex flex-wrap gap-3 justify-center">
                    {fetchedData.moreImageURL.map((img, index) => (
                      <div
                        className="bg-white p-2 rounded-lg shadow-lg mb-2 w-28 h-28 relative"
                        key={typeof img === "string" ? img : index}
                      >
                        <img
                          src={getImageUrl(img, URL)}
                          alt="img"
                          className="h-full w-full object-contain"
                        />
                        <button
                          onClick={() => deleteOneProductImage(index)}
                          className="absolute -top-2 -right-2 text-xl p-2 bg-blue-100 hover:bg-blue-200 rounded-full"
                        >
                          <AiOutlineDelete />
                        </button>
                      </div>
                    ))}
                  </div>
                  <button
                    className="mt-4 bg-[#A53030] text-white font-bold py-2 px-4 rounded"
                    onClick={() =>
                      setFetchedData({
                        ...fetchedData,
                        ["moreImageURL"]: [],
                      })
                    }
                  >
                    Delete All
                  </button>
                </div>
              ) : (
                <>
                  <p className="admin-label my-2">Drop Here</p>
                  <CustomFileInput onChange={handleMultipleImageInput} />
                </>
              )}
            </div>
            {/* Add Additional Images */}
            <div className="admin-div">
              <h1 className="font-bold">Add Additional Images</h1>
              <p className="mb-3 text-xs text-[#495347]">{imageSizeGuide.product}</p>
              <p className="admin-label my-2">
                Upload additional product images
              </p>
              <CustomFileInput onChange={handleMultipleImageInput} />
            </div>

            <ProductTechnicalOverviewFields
              value={fetchedData.technicalOverview}
              onChange={(technicalOverview) => setFetchedData((current) => ({ ...current, technicalOverview }))}
              imageFile={technicalImageFile}
              onImageChange={(file) => {
                setTechnicalImageFile(file);
                if (file === null) {
                  setFetchedData((current) => ({ ...current, technicalOverview: { ...current.technicalOverview, technicalImageURL: "" } }));
                }
              }}
            />
            <ProductFeaturePointsFields
              value={fetchedData.featurePoints}
              onChange={(featurePoints) => setFetchedData((current) => ({ ...current, featurePoints }))}
            />
            <ProductStorefrontOptionsFields
              attributes={fetchedData.attributes}
              onAttributesChange={(attributes) => setFetchedData((current) => ({ ...current, attributes }))}
              safetyBadges={fetchedData.safetyBadges}
              onSafetyBadgesChange={(safetyBadges) => setFetchedData((current) => ({ ...current, safetyBadges }))}
            />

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

              {Array.isArray(fetchedData.faqs) && fetchedData.faqs.length > 0 && (
                <div className="border mt-5 rounded-lg">
                  {fetchedData.faqs.map((f, index) => (
                    <div
                      key={index}
                      className={`px-3 py-3 ${index % 2 === 0 ? "bg-gray-100" : "bg-white"}`}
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
              <table className="border mt-5 rounded-lg w-full">
                <thead>
                  <tr className="bg-gray-100">
                    <th className="px-2 py-1 w-2/6">Name</th>
                    <th className="px-2 py-1 w-2/6">Value</th>
                    <th className="px-2 py-1 w-1/6">Image Index</th>
                    <th className="px-2 py-1 w-1/6">Quantity</th>
                    <th className="px-2 py-1 w-1/6">Highlighted</th>
                    <th className="px-2 py-1 w-1/6">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {fetchedData.attributes.map((at, index) => (
                    <tr key={at._id || index}>
                      <td className="px-2 py-1">
                        <input
                          className="admin-input-no-m w-full"
                          type="text"
                          value={at.name}
                          onChange={(e) =>
                            handleAttributeChange(index, "name", e.target.value)
                          }
                        />
                      </td>
                      <td className="px-2 py-1">
                        <input
                          className="admin-input-no-m w-full"
                          type="text"
                          value={at.value}
                          onChange={(e) =>
                            handleAttributeChange(
                              index,
                              "value",
                              e.target.value
                            )
                          }
                        />
                      </td>
                      <td className="px-2 py-1">
                        <input
                          className="admin-input-no-m w-full"
                          type="text"
                          value={at.imageIndex || ""}
                          onChange={(e) =>
                            handleAttributeChange(
                              index,
                              "imageIndex",
                              e.target.value
                            )
                          }
                        />
                      </td>
                      <td className="px-2 py-1">
                        <input
                          className="admin-input-no-m w-full"
                          type="text"
                          value={at.quantity || ""}
                          onChange={(e) =>
                            handleAttributeChange(
                              index,
                              "quantity",
                              e.target.value
                            )
                          }
                        />
                      </td>
                      <td className="px-2 py-1">
                        <input
                          className="admin-input-no-m w-full"
                          type="checkbox"
                          checked={at.isHighlight}
                          onChange={(e) => {
                            handleAttributeChange(
                              index,
                              "isHighlight",
                              e.target.checked
                            );
                          }}
                        />
                      </td>
                      <td className="px-2 py-1 text-center">
                        <button
                          onClick={() => handleDeleteAttribute(index)}
                          className="text-xl text-gray-500 hover:text-gray-800 active:text-black"
                        >
                          <AiOutlineDelete />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div> */}
          </div>
          {/* Pricing */}
          <div className="lg:w-2/6">
            <div className="admin-div">
              <h1 className="font-bold">Product Pricing</h1>
              <label className="admin-label" htmlFor="edit-product-weight">Shipping weight per unit (g)</label>
              <input id="edit-product-weight" className="admin-input" type="number" min="1" max="100000" step="1"
                placeholder="Use store default" value={fetchedData.shippingWeightGrams ?? ""}
                onChange={event => setFetchedData(current => ({ ...current, shippingWeightGrams: event.target.value }))} />
              <p className="admin-label">Selling Price</p>
              <input
                type="number"
                name="price"
                placeholder="Type product selling price here"
                className="admin-input"
                value={fetchedData.price || ""}
                onChange={handleInputChange}
              />
              <p className="admin-label">Cost Price</p>
              <input
                type="number"
                name="costPrice"
                placeholder="Type actual cost price here"
                className="admin-input"
                value={fetchedData.costPrice || ""}
                onChange={handleInputChange}
              />
              <p className="admin-label">Strike Price (MRP)</p>
              <input
                type="number"
                name="markup"
                placeholder="Type product strike price (MRP) here"
                className="admin-input"
                value={fetchedData.markup || ""}
                onChange={handleInputChange}
              />
              <p className="admin-label">Discount (%)</p>
              <input
                type="number"
                name="offer"
                className="admin-input"
                value={fetchedData.offer || 0}
                disabled
              />
            </div>
            {/* Tax & Batch Information */}
            <div className="admin-div">
              <h1 className="font-bold">Tax & Batch Information</h1>
              <p className="admin-label">HSN Code</p>
              <input
                type="text"
                name="hsnCode"
                placeholder="Enter HSN code"
                className="admin-input"
                value={fetchedData.hsnCode || ""}
                onChange={handleInputChange}
              />
              <p className="admin-label">GST %</p>
              <input
                type="number"
                name="gstPercent"
                placeholder="Enter GST percentage"
                className="admin-input"
                min="0"
                max="100"
                value={fetchedData.gstPercent || ""}
                onChange={handleInputChange}
              />
              <p className="admin-label">Batch No</p>
              <input
                type="text"
                name="batchNo"
                placeholder="Enter batch number"
                className="admin-input"
                value={fetchedData.batchNo || ""}
                onChange={handleInputChange}
              />
              <p className="admin-label">Expiry Date</p>
              <input
                type="date"
                name="expiryDate"
                className="admin-input"
                value={fetchedData.expiryDate ? fetchedData.expiryDate.substring(0, 10) : ""}
                onChange={handleInputChange}
              />
            </div>
            <div className="admin-div">
              <h1 className="font-bold">Category</h1>
              <p className="admin-label">Product Category</p>
              <select
                name="category"
                id="categories"
                className="admin-input"
                value={fetchedData.category || ""}
                onChange={handleInputChange}
              >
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
                className="admin-input capitalize"
                value={fetchedData.status || ""}
                onChange={handleInputChange}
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

export default EditProduct;
