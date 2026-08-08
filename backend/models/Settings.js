const mongoose = require('mongoose');

const settingsSchema = new mongoose.Schema(
  {
    storeName: { type: String, default: 'أبو حفصة ستور' },
    storeImage: { type: String, default: '' },
    ownerName: { type: String, default: '' },
    ownerImage: { type: String, default: '' },
    aboutText: { type: String, default: '' },
    whatsappNumber: { type: String, default: '' },
  },
  { timestamps: true }
);

// Always work with a single settings document
settingsSchema.statics.getSingleton = async function () {
  let settings = await this.findOne();
  if (!settings) settings = await this.create({});
  return settings;
};

module.exports = mongoose.model('Settings', settingsSchema);
