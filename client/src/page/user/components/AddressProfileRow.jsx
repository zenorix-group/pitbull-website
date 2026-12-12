import React from "react";

const AddressProfileRow = ({ item, setToBeEditedAddress, toggleDeleteModal, toggleEditAddress }) => {
  const place = [item.city, item.regionState, item.pinCode].filter(Boolean).join(", ");

  return (
    <article className="profile-address-card">
      <div className="profile-address-name"><strong>{item.firstName} {item.lastName}</strong></div>
      <p>{item.address}</p>
      {place && <p>{place}</p>}
      {item.country && <p>{item.country}</p>}
      {item.phoneNumber && <p>{item.phoneNumber}</p>}
      <div className="profile-address-actions">
        <button type="button" onClick={() => { setToBeEditedAddress(item); toggleEditAddress(); }}>Edit</button>
        <button type="button" onClick={() => toggleDeleteModal(item._id)}>Delete</button>
      </div>
    </article>
  );
};

export default AddressProfileRow;
