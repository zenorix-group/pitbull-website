import React, { useEffect, useState } from "react";
import { AiOutlinePlus, AiOutlineEdit, AiOutlineDelete } from "react-icons/ai";
import {
  deleteCategory,
} from "../../../../redux/actions/admin/categoriesAction";
import { useNavigate, useSearchParams } from "react-router-dom";
import { useSelector, useDispatch } from "react-redux";
import { getCategories } from "../../../../redux/actions/admin/categoriesAction";
import date from "date-and-time";
import BreadCrumbs from "../../Components/BreadCrumbs";
import JustLoading from "../../../../components/JustLoading";
import StatusComponent from "../../../../components/StatusComponent";
import FilterArray from "../../Components/FilterArray";
import SearchBar from "../../../../components/SearchBar";
import { URL } from "@common/api";
import { getImageUrl } from "../../../../Common/functions";
import Pagination from "../../../../components/Pagination";
import HomeCategoryPicker from "../../Components/HomeCategoryPicker";
import { confirmDialog } from "../../Components/ConfirmDialog";

const TotalProductsCard = ({ total }) => {
  return (
    <div className="bg-white rounded-lg shadow-md p-5 mb-5">
      <h2 className="text-lg font-semibold">Total Categories</h2>
      <p className="text-2xl font-bold">{total}</p>
    </div>
  );
};

const Categories = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const { categories, loading, error, totalAvailableCategories } = useSelector(
    (state) => state.categories
  );

  const user = useSelector((state) => state.user.user);
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [searchParams, setSearchParams] = useSearchParams();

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

  useEffect(() => {
    dispatch(getCategories(searchParams));
    const params = new URLSearchParams(window.location.search);
    const pageNumber = params.get("page");
    setPage(parseInt(pageNumber || 1));
  }, [searchParams]);

  return (
    <>
  <div className="p-5 w-full min-h-screen overflow-x-hidden md:overflow-visible text-sm">
        <SearchBar
          handleClick={handleFilter}
          search={search}
          setSearch={setSearch}
        />
  <div className="flex flex-col md:flex-row justify-between items-start md:items-center font-semibold gap-3 md:gap-0">
          <div>
            <h1 className="font-bold text-2xl">Category</h1>
            <BreadCrumbs list={["Dashboard", "Category List"]} />
            <FilterArray
              list={["all", "active", "blocked"]}
              handleClick={handleFilter}
            />
          </div>
          <button
            className="admin-button-fl bg-black text-white"
            onClick={() => navigate("create")}
          >
            <AiOutlinePlus />
            Create New Category
          </button>
        </div>
        <TotalProductsCard total={totalAvailableCategories} />
        <div className="overflow-x-scroll lg:overflow-hidden bg-white rounded-lg">
          {loading ? (
            <div className="flex items-center justify-center h-96">
              <JustLoading size={10} />
            </div>
          ) : (
            categories && (
              <table className="w-full min-w-max table-auto ">
                <thead className="font-normal">
                  <tr className="border-b border-gray-200">
                    <th className="admin-table-head">Name</th>
                    <th className="admin-table-head">Description</th>
                    <th className="admin-table-head">Created</th>
                    <th className="admin-table-head">Status</th>
                    <th className="admin-table-head">Action</th>
                  </tr>
                </thead>
                <tbody>
                  {categories.map((category, index) => {
                    const isLast = index === categories.length - 1;
                    const classes = isLast
                      ? "p-4"
                      : "p-4 border-b border-gray-200 ";

                    return (
                      <tr
                        key={category._id}
                        className={`${classes} hover:bg-gray-200 active:bg-gray-300 cursor-pointer`}
                        onClick={() => navigate(`edit/${category._id}`)}
                      >
                        <td className="admin-table-row flex items-center gap-2">
                          <div className="h-12 w-12 shrink-0 overflow-hidden rounded-md border border-[#394136]">
                            {category.imgURL ? (
                              <img
                                src={getImageUrl(category.imgURL, URL)}
                                alt=""
                                className="h-full w-full object-cover"
                                loading="lazy"
                              />
                            ) : (
                              <span className="flex h-full items-center justify-center text-xs text-[#b5bfb0]">No image</span>
                            )}
                          </div>

                          {category.name}
                        </td>
                        <td className="admin-table-row">
                          {category.description}
                        </td>
                        <td className="admin-table-row">
                          {category.createdAt
                            ? date.format(
                                new Date(category.createdAt),
                                "MMM DD YYYY"
                              )
                            : "No Data"}
                        </td>
                        <td>
                          <StatusComponent
                            status={category.isActive ? "Active" : "Blocked"}
                          />
                        </td>
                        <td className="admin-table-row">
                          <div className="flex items-center gap-4 text-lg">
                            <span
                              className="hover:text-gray-500"
                              onClick={(e) => {
                                e.stopPropagation();
                                navigate(`edit/${category._id}`);
                              }}
                              title="Edit"
                            >
                              <AiOutlineEdit />
                            </span>
                            <span
                              className="hover:text-red-500"
                              onClick={async (e) => {
                                e.stopPropagation();
                                const ok = await confirmDialog({
                                  title: "Delete category?",
                                  message: `"${category.name}" will be deleted. This cannot be undone.`,
                                });
                                if (!ok) return;
                                try {
                                  await dispatch(deleteCategory(category._id)).unwrap();
                                  // Refresh list with current search params
                                  dispatch(getCategories(searchParams));
                                } catch (err) {
                                  console.error("Failed to delete category", err);
                                }
                              }}
                              title="Delete"
                            >
                              <AiOutlineDelete />
                            </span>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )
          )}
        </div>
        <div className="py-5">
          <Pagination
            handleClick={handleFilter}
            page={page}
            number={10}
            totalNumber={totalAvailableCategories}
          />
        </div>
        {user?.role === "superAdmin" && <HomeCategoryPicker />}
      </div>
    </>
  );
};

export default Categories;
