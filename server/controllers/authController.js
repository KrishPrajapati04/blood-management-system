import User from "../models/User.js";

export const registerUser = async (req, res) => {
  const {
    name,
    email,
    password,
    phone,
    bloodGroup,
  } = req.validatedBody;

  const existingUser = await User.findOne({ email });

  if (existingUser) {
    return res.status(409).json({
      success: false,
      message: "An account with this email already exists",
    });
  }

  const user = await User.create({
    name,
    email,
    password,
    phone,
    bloodGroup,
    role: "user",
  });

  res.status(201).json({
    success: true,
    message: "User registered successfully",
    data: {
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        bloodGroup: user.bloodGroup,
        role: user.role,
        createdAt: user.createdAt,
      },
    },
  });
};