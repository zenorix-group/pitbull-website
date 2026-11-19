export const storeEmail = "info@pitbullsafety.com";
export const whatsappNumber = "+971 56 72 72 100";
export const whatsappUrl = `https://wa.me/${whatsappNumber.replace(/\D/g, "")}`;
export const showroomPhone = "+971 6 533 5697";
export const showroomPhoneUrl = `tel:+${showroomPhone.replace(/\D/g, "")}`;
export const mainShowroom = "Maliha Road, Industrial Area 18, Sharjah, UAE";
export const mapSearch = (address) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
