const mongoose = require('mongoose');

const UserSchema = new mongoose.Schema({
  name: { 
    type: String, 
    required: true,
    trim: true
  },
  age: { 
    type: Number, 
    required: true 
  },
  email: { 
    type: String, 
    required: true, 
    unique: true,
    trim: true,
    lowercase: true
  },
  password: { 
    type: String, 
    required: true 
  },
  role: { 
    type: String, 
    enum: ['admin', 'employee', 'user'], 
    default: 'user' 
  },
  fcmToken: { 
    type: String, 
    default: null 
  },
  activeTicketsCount: { 
    type: Number, 
    default: 0 
  }
}, {
  timestamps: true
});

// Index roles for quick lookup of available employees
UserSchema.index({ role: 1, activeTicketsCount: 1 });

module.exports = mongoose.model('User', UserSchema);
