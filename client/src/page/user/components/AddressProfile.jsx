import React, { useEffect, useState } from "react";
import {
  getAddresses,
  deleteAddress,
} from "../../../redux/actions/user/addressActions";
import Address from "./Address";
import AccountModal from "./AccountModal";
import ConfirmModal from "../../../components/ConfirmModal";
import AddressEdit from "./AddressEdit";
import { useDispatch, useSelector } from "react-redux";
import AddressProfileRow from "./AddressProfileRow";
import { MapPin, Plus } from "lucide-react";

const AddressProfile = () => {
  const dispatch = useDispatch();

  const { addresses: saved } = useSelector((state) => state.address);
  const addresses = Array.isArray(saved) ? saved : [];

  // Fetching address when the page is loading
  useEffect(() => {
    dispatch(getAddresses());
  }, []);

  // Selecting the first address as default when the address are loaded
  useEffect(() => {
    setCreateAddress(false);
    setEnableDeleteModal(false);
    setEditAddressModal(false);
  }, [saved]);

  // Displaying address modal for creating address
  const [createAddress, setCreateAddress] = useState(false);
  const toggleAddress = () => {
    setCreateAddress(!createAddress);
  };

  // Enabling delete modal
  const [enableDeleteModal, setEnableDeleteModal] = useState(false);
  const toggleDeleteModal = (deleteAddressId) => {
    setEnableDeleteModal(!enableDeleteModal);
    setToBeDeletedId(deleteAddressId);
  };

  // Dispatching the delete function
  const [toBeDeletedId, setToBeDeletedId] = useState("");
  const dispatchDeleteAddress = () => {
    dispatch(deleteAddress(toBeDeletedId));
  };

  const [toBeEditedAddress, setToBeEditedAddress] = useState({});
  const [editAddressModal, setEditAddressModal] = useState(false);
  const toggleEditAddress = () => {
    setEditAddressModal(!editAddressModal);
  };

  return (
    <>
      {createAddress && <AccountModal><Address closeToggle={toggleAddress} /></AccountModal>}
      {editAddressModal && (
        <AccountModal>
          <AddressEdit closeToggle={toggleEditAddress} address={toBeEditedAddress} />
        </AccountModal>
      )}
      {enableDeleteModal && (
        <ConfirmModal
          title="Delete Address?"
          description="Are you sure you want to delete this address? This action cannot be undone and you'll need to re-enter the address details if you want to use it again."
          type="danger"
          negativeAction={toggleDeleteModal}
          positiveAction={dispatchDeleteAddress}
        />
      )}
      <section className="profile-panel">
        <div className="profile-panel-heading">
          <h2>Saved addresses</h2>
          <button className="profile-lime-button" type="button" onClick={toggleAddress}><Plus size={15} /> Add new</button>
        </div>
        {addresses.length > 0 ? (
          <div className="profile-address-grid">
            {addresses.map((item, index) => (
              <AddressProfileRow
                item={item}
                key={item._id || index}
                setToBeEditedAddress={setToBeEditedAddress}
                toggleDeleteModal={toggleDeleteModal}
                toggleEditAddress={toggleEditAddress}
              />
            ))}
          </div>
        ) : (
          <div className="profile-empty-address"><MapPin size={18} /> Add your first delivery address</div>
        )}
      </section>
    </>
  );
};

export default AddressProfile;
