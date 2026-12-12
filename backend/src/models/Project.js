const mongoose = require('mongoose');

const payment = new mongoose.Schema({
  amount: { type: Number, required: true, min: 0.01 },
  date: { type: String, required: true },                       // YYYY-MM-DD
  type: { type: String, enum: ['Advance', 'Installment', 'Final', 'Other'], default: 'Installment' },
  mode: { type: String, enum: ['UPI', 'Bank transfer', 'Cash', 'Cheque', 'Card', 'Other'], default: 'UPI' },
  reference: { type: String, trim: true, maxlength: 120 },      // UTR / cheque number
  note: { type: String, trim: true, maxlength: 500 },
  recordedBy: String,
}, { timestamps: { createdAt: true, updatedAt: false } });

const schema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 200 },
  clientName: { type: String, required: true, trim: true, maxlength: 200 },
  contactPerson: { type: String, trim: true, maxlength: 200 },
  phone: { type: String, trim: true, maxlength: 40 },
  email: { type: String, trim: true, lowercase: true, maxlength: 200 },
  description: { type: String, maxlength: 5000 },
  quotationNumber: { type: String, trim: true, maxlength: 80 },  // optional link to a quotation
  totalAmount: { type: Number, required: true, min: 0.01 },      // agreed project value (incl. GST if any)
  advanceAmount: { type: Number, default: 0, min: 0 },           // agreed advance
  startDate: { type: String },
  dueDate: { type: String },
  status: { type: String, enum: ['Active', 'Completed', 'On hold', 'Cancelled'], default: 'Active', index: true },
  notes: { type: String, maxlength: 5000 },
  payments: [payment],
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'AdminUser' },
}, { timestamps: true });

module.exports = mongoose.models.Project || mongoose.model('Project', schema);
