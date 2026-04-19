const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
require('dotenv').config();

// User Model
const userSchema = new mongoose.Schema({
  name: String,
  email: String,
  password: String,
  role: String,
  permissions: Object,
  isActive: Boolean
});

const User = mongoose.model('User', userSchema);

async function createAdmin() {
  try {
    // MongoDB se connect karein
    await mongoose.connect('mongodb://localhost:27017/mango-store');
    console.log('MongoDB connected');

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: 'admin@mangostore.com' });
    if (existingAdmin) {
      console.log('Admin user already exists!');
      process.exit(0);
    }

    // Password hash karein 'admin123' ke liye
    const hashedPassword = await bcrypt.hash('admin123', 10);
    
    // Admin user create karein
    const adminUser = new User({
      name: 'Admin User',
      email: 'admin@mangostore.com',
      password: hashedPassword,
      role: 'admin',
      permissions: {
        manageProducts: true,
        manageOrders: true,
        manageInventory: true,
        viewReports: true,
        manageUsers: true
      },
      isActive: true
    });

    await adminUser.save();
    console.log('Admin user created successfully!');
    console.log('Email: admin@mangostore.com');
    console.log('Password: admin123');
    
    process.exit(0);
  } catch (error) {
    console.error('Error:', error);
    process.exit(1);
  }
}

createAdmin();