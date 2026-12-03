// Promote an existing user to admin, or create a new admin account.
//
// Usage:
//   npm run create-admin -- <username> <email> <password>
//
// If a user with the given username or email already exists, that account is
// promoted to admin and the password argument is ignored.
import "dotenv/config";
import mongoose from "mongoose";
import bcrypt from "bcryptjs";
import User from "../api/model/user.model.js";

const [username, email, password] = process.argv.slice(2);

if (!username || !email) {
  console.error(
    "Usage: npm run create-admin -- <username> <email> <password>",
  );
  process.exit(1);
}

const mongoUri = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/estate";

try {
  await mongoose.connect(mongoUri);

  const existingUser = await User.findOne({
    $or: [{ username }, { email }],
  });

  if (existingUser) {
    existingUser.role = "admin";
    existingUser.status = "active";
    await existingUser.save();
    console.log(`Promoted ${existingUser.email} to admin.`);
  } else {
    if (!password) {
      console.error(
        "A password is required when creating a new admin account.",
      );
      process.exitCode = 1;
    } else if (password.length < 6) {
      console.error("Password must be at least 6 characters.");
      process.exitCode = 1;
    } else {
      await User.create({
        username,
        email,
        password: bcrypt.hashSync(password, 10),
        role: "admin",
        status: "active",
      });
      console.log(`Created admin account ${email}.`);
    }
  }
} catch (err) {
  console.error("Could not create the admin account:", err.message);
  process.exitCode = 1;
} finally {
  await mongoose.disconnect();
}
