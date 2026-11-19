import React from "react";
import date from "date-and-time";
import StatusComponent from "../../../../components/StatusComponent";
import ProfileImage from "../../../../components/ProfileImage";

const TableRow = ({ isLast, admin, toggleBlockUnBlockModal, editPermissions }) => {
  const classes = isLast ? "p-4" : "p-4 border-b border-gray-200 ";

  return (
    <tr
      className={`${classes} hover:bg-gray-200 active:bg-gray-300 cursor-pointer`}
    >
      <td className="admin-table-row flex items-center gap-2">
        <div className="w-10 h-10 overflow-clip flex justify-center items-center">
          <ProfileImage user={admin} radius="md" />
        </div>
        {admin.firstName} {admin.lastName}
      </td>
      <td className="admin-table-row">{admin.email}</td>
      <td className="admin-table-row">{admin.phoneNumber}</td>
      <td className="admin-table-row">
        <StatusComponent status={admin.isActive ? "Active" : "Blocked"} />
      </td>
      <td className="admin-table-row">
        {admin.createdAt
          ? date.format(new Date(admin.createdAt), "MMM DD YYYY")
          : "No Data"}
      </td>
      <td className="admin-table-row">
        <div className="flex flex-wrap items-center justify-end gap-3">
          <button type="button" className="underline" onClick={() => editPermissions(admin)}>Edit permissions</button>
          <button type="button" className="underline" onClick={() => toggleBlockUnBlockModal({ id: admin._id, status: admin.isActive })}>
            Change status
          </button>
        </div>
      </td>
    </tr>
  );
};

export default TableRow;
