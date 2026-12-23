import mongoose from "mongoose";

import BloodRequest from "../models/BloodRequest.js";
import BloodStock from "../models/BloodStock.js";
import Notification from "../models/Notification.js";
import StockMovement from "../models/StockMovement.js";
import {
  createAdminNotifications,
  createStockShortageNotifications,
} from "../utils/adminNotifications.js";

const toMemberRequest = bloodRequest => {
  const request = bloodRequest.toObject();
  const { adminNote, ...memberRequest } = request;

  if (request.status === "REJECTED") {
    memberRequest.rejectionReason = adminNote || null;
  }

  return memberRequest;
};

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

    await createAdminNotifications({
      type:
        urgency === "URGENT"
          ? "URGENT_REQUEST_SUBMITTED"
          : "REQUEST_SUBMITTED",
      title:
        urgency === "URGENT"
          ? "Urgent Blood Request"
          : "New Blood Request",
      message:
        `${bloodRequest.patientName} needs ${bloodRequest.unitsRequested} units of ${bloodRequest.bloodGroup} blood.`,
      relatedRequest: bloodRequest._id,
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
        requests: requests.map(toMemberRequest),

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
  const { requestId } = req.params;

  if (!mongoose.isValidObjectId(requestId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid blood request ID",
    });
  }

  const session = await mongoose.startSession();

  try {
    const { adminNote } = req.validatedBody;
    let bloodRequest;

    await session.withTransaction(async () => {
      bloodRequest =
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
            session,
          }
        );

      if (!bloodRequest) {
        const existingRequest =
          await BloodRequest.findById(requestId).session(
            session
          );

        const error = new Error();

        if (!existingRequest) {
          error.message = "Blood request not found";
          error.statusCode = 404;
        } else {
          error.message =
            `Only pending requests can be approved. Current status: ${existingRequest.status}`;
          error.statusCode = 409;
        }

        throw error;
      }

      await Notification.create(
        [
          {
            recipient: bloodRequest.requester,
            type: "REQUEST_APPROVED",
            title: "Blood Request Approved",
            message:
              `Your request for ${bloodRequest.unitsRequested} units of ${bloodRequest.bloodGroup} blood has been approved.`,
            relatedRequest: bloodRequest._id,
          },
        ],
        { session }
      );
    });

    await bloodRequest.populate({
      path: "reviewedBy",
      select: "name email role",
    });

    return res.status(200).json({
      success: true,
      message: "Blood request approved successfully",
      data: {
        request: bloodRequest,
      },
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    next(error);
  } finally {
    await session.endSession();
  }
};

export const rejectBloodRequest = async (
  req,
  res,
  next
) => {
  const { requestId } = req.params;

  if (!mongoose.isValidObjectId(requestId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid blood request ID",
    });
  }

  const session = await mongoose.startSession();

  try {
    const { adminNote } = req.validatedBody;
    let bloodRequest;

    await session.withTransaction(async () => {
      bloodRequest =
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
            session,
          }
        );

      if (!bloodRequest) {
        const existingRequest =
          await BloodRequest.findById(requestId).session(
            session
          );

        const error = new Error();

        if (!existingRequest) {
          error.message = "Blood request not found";
          error.statusCode = 404;
        } else {
          error.message =
            `Only pending requests can be rejected. Current status: ${existingRequest.status}`;
          error.statusCode = 409;
        }

        throw error;
      }

      await Notification.create(
        [
          {
            recipient: bloodRequest.requester,
            type: "REQUEST_REJECTED",
            title: "Blood Request Rejected",
            message:
              `Your request for ${bloodRequest.unitsRequested} units of ${bloodRequest.bloodGroup} blood has been rejected.`,
            relatedRequest: bloodRequest._id,
          },
        ],
        { session }
      );
    });

    await bloodRequest.populate({
      path: "reviewedBy",
      select: "name email role",
    });

    return res.status(200).json({
      success: true,
      message: "Blood request rejected successfully",
      data: {
        request: bloodRequest,
      },
    });
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    next(error);
  } finally {
    await session.endSession();
  }
};

export const fulfillBloodRequest = async (
  req,
  res,
  next
) => {
  const { requestId } = req.params;

  if (!mongoose.isValidObjectId(requestId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid blood request ID",
    });
  }

  const session = await mongoose.startSession();

  try {
    let fulfilledRequest;
    let updatedStock;
    let movement;

    await session.withTransaction(async () => {
      fulfilledRequest =
        await BloodRequest.findOneAndUpdate(
          {
            _id: requestId,
            status: "APPROVED",
          },
          {
            $set: {
              status: "FULFILLED",
              fulfilledAt: new Date(),
            },
          },
          {
            new: true,
            runValidators: true,
            session,
          }
        );

      if (!fulfilledRequest) {
        const existingRequest =
          await BloodRequest.findById(
            requestId
          ).session(session);

        const error = new Error();

        if (!existingRequest) {
          error.message =
            "Blood request not found";
          error.statusCode = 404;
        } else {
          error.message =
            `Only approved requests can be fulfilled. Current status: ${existingRequest.status}`;
          error.statusCode = 409;
        }

        throw error;
      }

      const previousStock =
        await BloodStock.findOne({
          bloodGroup:
            fulfilledRequest.bloodGroup,
        }).session(session);

      updatedStock =
        await BloodStock.findOneAndUpdate(
          {
            bloodGroup:
              fulfilledRequest.bloodGroup,

            units: {
              $gte:
                fulfilledRequest.unitsRequested,
            },
          },
          {
            $inc: {
              units:
                -fulfilledRequest.unitsRequested,
            },

            $set: {
              lastUpdatedBy: req.user._id,
            },
          },
          {
            new: true,
            runValidators: true,
            session,
          }
        );

      if (!updatedStock) {
        const error = new Error();

        if (!previousStock) {
          error.message =
            "Blood stock record not found";
          error.statusCode = 404;
        } else {
          error.message =
            "Insufficient blood stock to fulfill this request";
          error.statusCode = 409;
        }

        throw error;
      }

      const createdMovements =
        await StockMovement.create(
          [
            {
              bloodGroup:
                fulfilledRequest.bloodGroup,

              type: "REQUEST_FULFILLMENT",

              direction: "OUT",

              units:
                fulfilledRequest.unitsRequested,

              balanceAfter:
                updatedStock.units,

              performedBy: req.user._id,

              relatedRequest:
                fulfilledRequest._id,
            },
          ],
          {
            session,
          }
        );

      movement = createdMovements[0];

      await createStockShortageNotifications(
        previousStock,
        updatedStock,
        session
      );

      await Notification.create(
        [
          {
            recipient: fulfilledRequest.requester,
            type: "REQUEST_FULFILLED",
            title: "Blood Request Fulfilled",
            message:
              `Your request for ${fulfilledRequest.unitsRequested} units of ${fulfilledRequest.bloodGroup} blood has been fulfilled.`,
            relatedRequest: fulfilledRequest._id,
          },
        ],
        { session }
      );
    });

    await fulfilledRequest.populate([
      {
        path: "requester",
        select: "name email phone bloodGroup",
      },
      {
        path: "reviewedBy",
        select: "name email role",
      },
    ]);

    return res.status(200).json({
      success: true,
      message:
        "Blood request fulfilled successfully",

      data: {
        request: fulfilledRequest,
        stock: updatedStock,
        movement,
      },
    });
  } catch (error) {
    if (error.statusCode) {
      return res
        .status(error.statusCode)
        .json({
          success: false,
          message: error.message,
        });
    }

    next(error);
  } finally {
    await session.endSession();
  }
};

export const cancelBloodRequest = async (
  req,
  res,
  next
) => {
  try {
    const { requestId } = req.params;

    const { cancellationReason } =
      req.validatedBody;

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

          requester: req.user._id,

          status: {
            $in: ["PENDING", "APPROVED"],
          },
        },
        {
          $set: {
            status: "CANCELLED",
            cancelledAt: new Date(),

            cancellationReason:
              cancellationReason ?? null,
          },
        },
        {
          new: true,
          runValidators: true,
        }
      );

    if (!bloodRequest) {
      const existingRequest =
        await BloodRequest.findById(
          requestId
        );

      if (!existingRequest) {
        return res.status(404).json({
          success: false,
          message: "Blood request not found",
        });
      }

      if (
        existingRequest.requester.toString() !==
        req.user._id.toString()
      ) {
        return res.status(404).json({
          success: false,
          message: "Blood request not found",
        });
      }

      return res.status(409).json({
        success: false,
        message:
          `This request cannot be cancelled. Current status: ${existingRequest.status}`,
      });
    }

    await createAdminNotifications({
      type: "REQUEST_CANCELLED",
      title: "Blood Request Cancelled",
      message:
        `${bloodRequest.patientName} cancelled a ${bloodRequest.bloodGroup} blood request.`,
      relatedRequest: bloodRequest._id,
    });

    return res.status(200).json({
      success: true,
      message:
        "Blood request cancelled successfully",

      data: {
        request: bloodRequest,
      },
    });
  } catch (error) {
    next(error);
  }
};
