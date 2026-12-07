const mongoose = require('mongoose');

const asset = { type: String, default: '' }; // stored filename inside storage/assets

const schema = new mongoose.Schema({
  singleton: { type: String, default: 'main', unique: true },
  name: { type: String, default: 'Neuronix Technology', trim: true },
  tagline: { type: String, default: 'Where Intelligence Meets Innovation', trim: true },
  address: { type: String, default: 'Raghavendra Colony, Bagalkot Road, Bijapur (Vijayapura) 586101, Karnataka', trim: true },
  phone: { type: String, default: '+91 91873 76646', trim: true },
  email: { type: String, default: 'neuronixtechnologies@gmail.com', trim: true },
  website: { type: String, default: 'web.neuronixtech.cloud', trim: true },
  gstin: { type: String, default: '', trim: true, uppercase: true },
  cin: { type: String, default: '', trim: true, uppercase: true },
  signatoryName: { type: String, default: 'Rahul J', trim: true },
  signatoryDesignation: { type: String, default: 'Authorized Signatory', trim: true },
  bankAccountName: { type: String, default: 'Neuronix Technology', trim: true },
  bankName: { type: String, default: '', trim: true },
  bankAccountNo: { type: String, default: '', trim: true },
  bankIfsc: { type: String, default: '', trim: true, uppercase: true },
  upi: { type: String, default: '', trim: true },
  logo: asset,
  signature: asset,
  stamp: asset,
  watermark: asset,
}, { timestamps: true });

module.exports = mongoose.models.CompanySettings || mongoose.model('CompanySettings', schema);
