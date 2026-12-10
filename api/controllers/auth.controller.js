import User from "../model/user.model.js";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { errorHandler } from "../error.js";
import { acceptPendingInvites } from "../utils/companyInvites.js";

const cookieOptions = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.NODE_ENV === "production",
};

const createToken = (user, remember = false) =>
  jwt.sign({ id: user._id }, process.env.JWT_SECRET, {
    expiresIn: remember ? "30d" : "7d",
  });

const REMEMBER_MAX_AGE = 30 * 24 * 60 * 60 * 1000;

const cookieOptionsFor = (remember = false) =>
  remember ? { ...cookieOptions, maxAge: REMEMBER_MAX_AGE } : cookieOptions;

const toPublicUser = (user) => {
  const publicUser = user.toObject();
  delete publicUser.password;
  publicUser.role = publicUser.role || "buyer";
  return publicUser;
};

export const signup = async (req, res, next) => {
  const username =
    typeof req.body.username === "string" ? req.body.username.trim() : "";
  const email =
    typeof req.body.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  const { password } = req.body;
  const role = req.body.role ?? "buyer";

  if (!username || !email || !password) {
    return next(errorHandler(400, "Username, email, and password are required"));
  }

  if (!["buyer", "owner", "agent", "company", "provider"].includes(role)) {
    return next(
      errorHandler(400, "Role must be buyer, owner, agent, company, or provider"),
    );
  }

  if (password.length < 6) {
    return next(errorHandler(400, "Password must be at least 6 characters"));
  }

  try {
    const existingUser = await User.findOne({ $or: [{ username }, { email }] });

    if (existingUser) {
      return next(errorHandler(409, "Username or email is already in use"));
    }

    const hashedPassword = bcrypt.hashSync(password, 10);
    const newUser = new User({
      username,
      email,
      password: hashedPassword,
      role,
    });

    await newUser.save();

    // A pending company invite wins over the role picked on the form.
    await acceptPendingInvites(newUser);

    res
      .cookie("access_token", createToken(newUser), cookieOptions)
      .status(201)
      .json(toPublicUser(newUser));
  } catch (err) {
    next(err);
  }
};

export const signin = async (req, res, next) => {
  const email =
    typeof req.body.email === "string"
      ? req.body.email.trim().toLowerCase()
      : "";
  const { password } = req.body;
  const remember = req.body.remember === true;

  if (!email || !password) {
    return next(errorHandler(400, "Email and password are required"));
  }

  try {
    const validUser = await User.findOne({ email });

    if (!validUser) {
      return next(errorHandler(404, "User not found!"));
    }

    if (validUser.status === "disabled") {
      return next(errorHandler(403, "Your account has been disabled"));
    }

    const validPassword = bcrypt.compareSync(password, validUser.password);

    if (!validPassword) {
      return next(errorHandler(401, "Wrong credentials"));
    }

    // Join any company that invited this email before issuing the session.
    await acceptPendingInvites(validUser);

    const token = createToken(validUser, remember);
    res
      .cookie("access_token", token, cookieOptionsFor(remember))
      .status(200)
      .json(toPublicUser(validUser));
  } catch (err) {
    next(err);
  }
};

export const signout = (req, res) => {
  res
    .clearCookie("access_token", cookieOptions)
    .status(200)
    .json("User signed out");
};

export const getMe = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return next(errorHandler(404, "User not found"));
    }

    if (user.status === "disabled") {
      return next(errorHandler(403, "Your account has been disabled"));
    }

    res.status(200).json(toPublicUser(user));
  } catch (err) {
    next(err);
  }
};
