const Setting = require('../../model/settingModel');
const { MARKET_SETTING } = require('../../util/storeMarkets');
const { REWARD_SETTING } = require('../../util/storeRewards');
const { RECOVERY_SETTING } = require('../../util/cartRecovery');

exports.getPublicSetting = async (req, res) => {
  try {
    const { key } = req.params;
    if ([MARKET_SETTING, REWARD_SETTING, RECOVERY_SETTING].includes(key)) return res.status(404).json({ error: 'Setting not found.' });
    const s = await Setting.findOne({ key });
    // Return only the value to public consumers
    return res.status(200).json(s ? s.value : null);
  } catch (err) {
    console.error('getPublicSetting error', err);
    return res.status(500).json({ message: 'Server error' });
  }
};
