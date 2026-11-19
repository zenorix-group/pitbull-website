const isCouponAvailable = (coupon, now = new Date()) => {
  if (!coupon || !coupon.isActive) return false;
  if (coupon.startDate && new Date(coupon.startDate) > now) return false;
  if (coupon.expirationDate && new Date(coupon.expirationDate) <= now) return false;
  if (Number(coupon.maximumUses) > 0 && Number(coupon.used || 0) >= Number(coupon.maximumUses)) return false;
  return true;
};

const couponMatchesBuyer = (coupon, userId) => !coupon?.rewardOwner || Boolean(userId && String(coupon.rewardOwner) === String(userId));

module.exports = { isCouponAvailable, couponMatchesBuyer };
