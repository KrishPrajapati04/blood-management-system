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
export const getMyBloodRequests = async (
  req,
  res,
  next
) => {
  try {
    const {
      page,
      limit,
      status,
    } = req.validatedQuery;

    const filter = {
      requester: req.user._id,
    };

    if (status) {
      filter.status = status;
    }

    const skip = (page - 1) * limit;

    const [requests, total] = await Promise.all([
      BloodRequest.find(filter)
        .sort({
          createdAt: -1,
          _id: -1,
        })
        .skip(skip)
        .limit(limit),

      BloodRequest.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    return res.status(200).json({
      success: true,
      data: {
        requests,

        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasPreviousPage: page > 1,
          hasNextPage: page < totalPages,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};
export const getAllBloodRequests = async (
  req,
  res,
  next
) => {
  try {
    const {
      page,
      limit,
      status,
      bloodGroup,
      urgency,
    } = req.validatedQuery;

    const filter = {};

    if (status) {
      filter.status = status;
    }

    if (bloodGroup) {
      filter.bloodGroup = bloodGroup;
    }

    if (urgency) {
      filter.urgency = urgency;
    }

    const skip = (page - 1) * limit;

    const [requests, total] = await Promise.all([
      BloodRequest.find(filter)
        .sort({
          createdAt: -1,
          _id: -1,
        })
        .skip(skip)
        .limit(limit)
        .populate({
          path: "requester",
          select: "name email phone bloodGroup",
        })
        .populate({
          path: "reviewedBy",
          select: "name email role",
        }),

      BloodRequest.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    return res.status(200).json({
      success: true,
      data: {
        requests,

        pagination: {
          page,
          limit,
          total,
          totalPages,
          hasPreviousPage: page > 1,
          hasNextPage: page < totalPages,
        },
      },
    });
  } catch (error) {
    next(error);
  }
};