import mongoose from "mongoose";

import Notification from "../models/Notification.js";

const relatedRequestSelect =
  "patientName bloodGroup unitsRequested urgency status neededBy";

export const getNotifications = async (req, res, next) => {
  try {
    const { page, limit, isRead } = req.validatedQuery;

    const filter = {
      recipient: req.user._id,
    };

    if (isRead !== undefined) {
      filter.isRead = isRead;
    }

    const skip = (page - 1) * limit;

    const [notifications, total] = await Promise.all([
      Notification.find(filter)
        .sort({
          createdAt: -1,
          _id: -1,
        })
        .skip(skip)
        .limit(limit)
        .populate({
          path: "relatedRequest",
          select: relatedRequestSelect,
        }),

      Notification.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    return res.status(200).json({
      success: true,
      data: {
        notifications,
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

export const getUnreadNotificationCount = async (
  req,
  res,
  next
) => {
  try {
    const unreadCount = await Notification.countDocuments({
      recipient: req.user._id,
      isRead: false,
    });

    return res.status(200).json({
      success: true,
      data: {
        unreadCount,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const markNotificationAsRead = async (req, res, next) => {
  const { notificationId } = req.params;

  if (!mongoose.isValidObjectId(notificationId)) {
    return res.status(400).json({
      success: false,
      message: "Invalid notification ID",
    });
  }

  try {
    let notification = await Notification.findOneAndUpdate(
      {
        _id: notificationId,
        recipient: req.user._id,
        isRead: false,
      },
      {
        $set: {
          isRead: true,
          readAt: new Date(),
        },
      },
      {
        returnDocument: "after",
      }
    );

    if (!notification) {
      notification = await Notification.findOne({
        _id: notificationId,
        recipient: req.user._id,
      });
    }

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    await notification.populate({
      path: "relatedRequest",
      select: relatedRequestSelect,
    });

    return res.status(200).json({
      success: true,
      message: "Notification marked as read",
      data: {
        notification,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const markAllNotificationsAsRead = async (
  req,
  res,
  next
) => {
  try {
    const readAt = new Date();
    const result = await Notification.updateMany(
      {
        recipient: req.user._id,
        isRead: false,
      },
      {
        $set: {
          isRead: true,
          readAt,
        },
      }
    );

    return res.status(200).json({
      success: true,
      data: {
        updatedCount: result.modifiedCount,
      },
    });
  } catch (error) {
    next(error);
  }
};
