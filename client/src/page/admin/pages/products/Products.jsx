import React, { useEffect, useState } from "react";
import { AiOutlinePlus } from "react-icons/ai";
import { FiDownload, FiUpload } from "react-icons/fi";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { getProducts } from "../../../../redux/actions/admin/productActions";
import TableRow from "./TableRow";
import BreadCrumbs from "../../Components/BreadCrumbs";
import FilterArray from "../../Components/FilterArray";
import JustLoading from "../../../../components/JustLoading";
import Pagination from "../../../../components/Pagination";
import SearchBar from "../../../../components/SearchBar";
import RangeDatePicker from "../../../../components/RangeDatePicker";
import ClearFilterButton from "../../Components/ClearFilterButton";
import Modal from "../../../../components/Modal";
import ProductExportModal from "../../Components/ExportModal/ProductExportModal";
import ProductImportModal from "../../Components/ImportModal/ProductImportModal";

const TotalProductsCard = ({ total }) => {
  return (
    <div className="bg-white rounded-lg shadow-md p-5 mb-5">
      <h2 className="text-lg font-semibold">Total Products</h2>
      <p className="text-2xl font-bold">{total}</p>
    </div>
  );
};


const Products = () => {
  const navigate = useNavigate();
  const location = useLocation();
  const dispatch = useDispatch();

  const { products, loading, error, totalAvailableProducts } = useSelector(
    (state) => state.products
  );

  // Export modal
  const [showExportModal, setShowExportModal] = useState(false);
  const toggleExportModal = () => setShowExportModal((prev) => !prev);
  const [showImportModal, setShowImportModal] = useState(false);

  // Filteration
  const [startingDate, setStartingDate] = useState("");
  const [endingDate, setEndingDate] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();

  const [skipInitialFetch] = useState(Boolean(location.state?.skipInitialFetch));

  const handleFilter = (type, value) => {
    const params = new URLSearchParams(window.location.search);
    if (value === "") {
      if (type === "page") {
        setPage(1);
      }
      params.delete(type);
    } else {
      if (type === "page" && value === 1) {
        params.delete(type);
        setPage(1);
      } else {
        params.set(type, value);
        if (type === "page") {
          setPage(value);
        }
      }
    }
    setSearchParams(params.toString() ? "?" + params.toString() : "");
  };

  // Removing filters
  const removeFilters = () => {
    const params = new URLSearchParams(window.location.search);
    params.delete("search");
    params.delete("page");
    params.delete("status");
    params.delete("startingDate");
    params.delete("endingDate");
    setSearch("");
    setStartingDate("");
    setEndingDate("");
    setSearchParams(params);
  };

  const searchParamsString = searchParams.toString();

  // Getting products details
  useEffect(() => {
    if (!skipInitialFetch) {
      dispatch(getProducts(searchParamsString));
    }
    const params = new URLSearchParams(window.location.search);
    const pageNumber = params.get("page");
    setPage(parseInt(pageNumber || 1));
  }, [searchParamsString, skipInitialFetch, dispatch]);

  // After a delete, reload the current page of results. If that was the last
  // product on a later page, step back a page instead of showing an empty one.
  const handleProductDeleted = () => {
    if (products?.length === 1 && page > 1) {
      handleFilter("page", page - 1);
    } else {
      dispatch(getProducts(searchParamsString));
    }
  };

  return (
    <>
      {showExportModal && (
        <Modal tab={<ProductExportModal toggleExportModal={toggleExportModal} />} />
      )}
      {showImportModal && <Modal tab={<ProductImportModal onClose={() => setShowImportModal(false)} onImported={() => dispatch(getProducts(searchParams.toString()))} />} />}
  <div className="p-5 w-full min-h-screen overflow-x-hidden md:overflow-visible text-sm">
        <SearchBar
          handleClick={handleFilter}
          search={search}
          setSearch={setSearch}
        />
  <div className="flex flex-col md:flex-row justify-between items-start md:items-center font-semibold gap-3 md:gap-0 mt-5">
          <div>
            <h1 className="font-bold text-2xl">Products</h1>
            <BreadCrumbs list={["Dashboard", "Product List"]} />
          </div>
          <div className="flex flex-wrap gap-3">
            <button
              className="admin-button-fl w-full md:w-auto bg-black text-white"
              onClick={() => navigate("add")}
            >
              <AiOutlinePlus />
              Add Product
            </button>
            <button
              className="admin-button-fl w-full md:w-auto bg-lime-300 hover:bg-lime-200 active:bg-lime-400 text-gray-950 flex items-center gap-1.5"
              onClick={() => setShowImportModal(true)}
            >
              <FiUpload />
              Import
            </button>
            <button
              className="admin-button-fl w-full md:w-auto bg-gray-200 hover:bg-gray-300 active:bg-gray-400 text-black flex items-center gap-1.5"
              onClick={toggleExportModal}
            >
              <FiDownload />
              Export
            </button>
          </div>
        </div>
  <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center font-semibold gap-3 lg:gap-0">
          <FilterArray
            list={[
              "all",
              "draft",
              "published",
              "out of stock",
              "low quantity",
              "unpublished",
            ]}
            handleClick={handleFilter}
          />
          <div className="flex flex-wrap my-2 gap-3 items-center">
            <RangeDatePicker
              handleFilter={handleFilter}
              startingDate={startingDate}
              setStartingDate={setStartingDate}
              endingDate={endingDate}
              setEndingDate={setEndingDate}
            />
            <ClearFilterButton handleClick={removeFilters} />
          </div>
        </div>

        <TotalProductsCard total={totalAvailableProducts} />
        
        <div className="overflow-x-auto bg-white rounded-lg">
          {loading ? (
            <div className="flex items-center justify-center min-h-screen">
              <JustLoading size={10} />
            </div>
          ) : (
            products && (
              <table className="w-full">
                <thead className="font-normal">
                  <tr className="border-b border-gray-200">
                    <th className="admin-table-head w-2/12">Name</th>
                    <th className="admin-table-head w-1/12">SKU</th>
                    <th className="admin-table-head w-3/12">Description</th>
                    <th className="admin-table-head w-1/12">Category</th>
                    <th className="admin-table-head w-1/12">Quantity</th>
                    <th className="admin-table-head w-1/12">Price</th>
                    <th className="admin-table-head w-1/12">Status</th>
                    <th className="admin-table-head w-1/12">Added</th>
                    <th className="admin-table-head w-1/12">Edit</th>
                    <th className="admin-table-head w-1/12">Delete</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((product, index) => {
                    return (
                      <TableRow
                        index={index}
                        length={products.length}
                        product={product}
                        onDeleted={handleProductDeleted}
                        key={product._id || index}
                      />
                    );
                  })}
                </tbody>
              </table>
            )
          )}
          <div className="py-5">
            <Pagination
              handleClick={handleFilter}
              page={page}
              number={10}
              totalNumber={totalAvailableProducts}
            />
          </div>
        </div>
      </div>
    </>
  );
};

export default Products;
