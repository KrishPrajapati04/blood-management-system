import BloodRequest from "../models/BloodRequest.js";

export const createBloodRequest = async (
  req,
  res,
  next
) => {
  try {
    const {
      patientName,
      bloodGroup,
      unitsRequested,
      urgency,
      hospitalName,
      neededBy,
    } = req.validatedBody;

    const bloodRequest = await BloodRequest.create({
      requester: req.user._id,
      patientName,
      bloodGroup,
      unitsRequested,
      urgency,
      hospitalName,
      neededBy,
    });

    return res.status(201).json({
      success: true,
      message: "Blood request created successfully",
      data: {
        request: bloodRequest,
      },
    });
  } catch (error) {
    next(error);
  }
};