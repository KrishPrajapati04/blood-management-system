import mongoose from "mongoose";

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

export const approveBloodRequest = async (
  req,
  res,
  next
) => {
  try {
    const { requestId } = req.params;
    const { adminNote } = req.validatedBody;

    if (!mongoose.isValidObjectId(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid blood request ID",
      });
    }

    const bloodRequest =
      await BloodRequest.findOneAndUpdate(
        {
          _id: requestId,
          status: "PENDING",
        },
        {
          $set: {
            status: "APPROVED",
            reviewedBy: req.user._id,
            reviewedAt: new Date(),
            adminNote: adminNote ?? null,
          },
        },
        {
          new: true,
          runValidators: true,
        }
      ).populate({
        path: "reviewedBy",
        select: "name email role",
      });

    if (!bloodRequest) {
      const existingRequest =
        await BloodRequest.findById(requestId);

      if (!existingRequest) {
        return res.status(404).json({
          success: false,
          message: "Blood request not found",
        });
      }

      return res.status(409).json({
        success: false,
        message: `Only pending requests can be approved. Current status: ${existingRequest.status}`,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Blood request approved successfully",
      data: {
        request: bloodRequest,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const rejectBloodRequest = async (
  req,
  res,
  next
) => {
  try {
    const { requestId } = req.params;
    const { adminNote } = req.validatedBody;

    if (!mongoose.isValidObjectId(requestId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid blood request ID",
      });
    }

    const bloodRequest =
      await BloodRequest.findOneAndUpdate(
        {
          _id: requestId,
          status: "PENDING",
        },
        {
          $set: {
            status: "REJECTED",
            reviewedBy: req.user._id,
            reviewedAt: new Date(),
            adminNote,
          },
        },
        {
          new: true,
          runValidators: true,
        }
      ).populate({
        path: "reviewedBy",
        select: "name email role",
      });

    if (!bloodRequest) {
      const existingRequest =
        await BloodRequest.findById(requestId);

      if (!existingRequest) {
        return res.status(404).json({
          success: false,
          message: "Blood request not found",
        });
      }

      return res.status(409).json({
        success: false,
        message: `Only pending requests can be rejected. Current status: ${existingRequest.status}`,
      });
    }

    return res.status(200).json({
      success: true,
      message: "Blood request rejected successfully",
      data: {
        request: bloodRequest,
      },
    });
  } catch (error) {
    next(error);
  }
};