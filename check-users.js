const mongoose = require('mongoose');
const dotenv = require('dotenv');
const User = require('./models/User');

dotenv.config();

mongoose.connect(process.env.MONGODB_URI)
  .then(async () => {
    const users = await User.find({});
    console.log("Users in DB:", users.map(u => ({ email: u.email, role: u.role, isActive: u.isActive })));
    process.exit(0);
  })
  .catch(err => {
    console.error(err);
    process.exit(1);
  });
