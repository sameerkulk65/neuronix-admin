const mongoose = require('mongoose');

const schema = new mongoose.Schema({ _id: String, seq: { type: Number, default: 0 } });
module.exports = mongoose.models.Counter || mongoose.model('Counter', schema);
