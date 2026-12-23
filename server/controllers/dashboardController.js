import BloodRequest from "../models/BloodRequest.js";
import BloodStock from "../models/BloodStock.js";
import StockMovement from "../models/StockMovement.js";
import User from "../models/User.js";
import { BLOOD_GROUPS } from "../constants/bloodGroups.js";

const requestStatusSummary = [
  {
    $group: {
      _id: null,
      totalRequests: { $sum: 1 },
      pendingRequests: {
        $sum: {
          $cond: [{ $eq: ["$status", "PENDING"] }, 1, 0],
        },
      },
      approvedRequests: {
        $sum: {
          $cond: [{ $eq: ["$status", "APPROVED"] }, 1, 0],
        },
      },
      fulfilledRequests: {
        $sum: {
          $cond: [{ $eq: ["$status", "FULFILLED"] }, 1, 0],
        },
      },
      rejectedRequests: {
        $sum: {
          $cond: [{ $eq: ["$status", "REJECTED"] }, 1, 0],
        },
      },
      cancelledRequests: {
        $sum: {
          $cond: [{ $eq: ["$status", "CANCELLED"] }, 1, 0],
        },
      },
      urgentPendingRequests: {
        $sum: {
          $cond: [
            {
              $and: [
                { $eq: ["$urgency", "URGENT"] },
                { $eq: ["$status", "PENDING"] },
              ],
            },
            1,
            0,
          ],
        },
      },
    },
  },
];

const emptyRequestSummary = {
  totalRequests: 0,
  pendingRequests: 0,
  approvedRequests: 0,
  fulfilledRequests: 0,
  rejectedRequests: 0,
  cancelledRequests: 0,
  urgentPendingRequests: 0,
};

export const getDashboardSummary = async (req, res, next) => {
  try {
    const [
      totalUsers,
      activeUsers,
      requestSummary,
      stocks,
      recentRequests,
      recentStockMovements,
    ] =
      await Promise.all([
        User.countDocuments({ role: "user" }),
        User.countDocuments({ role: "user", isActive: true }),
        BloodRequest.aggregate(requestStatusSummary),
        BloodStock.find({})
          .select("bloodGroup units minimumUnits")
          .exec(),
        BloodRequest.find({})
          .select(
            "patientName bloodGroup unitsRequested urgency status hospitalName neededBy createdAt requester"
          )
          .sort({ createdAt: -1, _id: -1 })
          .limit(5)
          .populate({
            path: "requester",
            select: "name email bloodGroup",
          })
          .exec(),
        StockMovement.find({})
          .select(
            "bloodGroup type direction units balanceAfter relatedRequest createdAt performedBy"
          )
          .sort({ createdAt: -1, _id: -1 })
          .limit(5)
          .populate({
            path: "performedBy",
            select: "name email role",
          })
          .exec(),
      ]);

    const stockByBloodGroup = new Map(
      stocks.map((stock) => [stock.bloodGroup, stock])
    );

    const bloodGroups = BLOOD_GROUPS
      .map((bloodGroup) => stockByBloodGroup.get(bloodGroup))
      .filter(Boolean)
      .map((stock) => ({
        bloodGroup: stock.bloodGroup,
        units: stock.units,
        minimumUnits: stock.minimumUnits,
        status: stock.status,
      }));

    const totalUnits = stocks.reduce(
      (total, stock) => total + stock.units,
      0
    );

    const outOfStockGroups = stocks.filter(
      (stock) => stock.units === 0
    ).length;

    const lowStockGroups = stocks.filter(
      (stock) =>
        stock.units > 0 && stock.units <= stock.minimumUnits
    ).length;

    const requestCounts = requestSummary[0] || emptyRequestSummary;

    return res.status(200).json({
      success: true,
      data: {
        users: {
          totalUsers,
          activeUsers,
        },
        requests: {
          totalRequests: requestCounts.totalRequests,
          pendingRequests: requestCounts.pendingRequests,
          approvedRequests: requestCounts.approvedRequests,
          fulfilledRequests: requestCounts.fulfilledRequests,
          rejectedRequests: requestCounts.rejectedRequests,
          cancelledRequests: requestCounts.cancelledRequests,
          urgentPendingRequests:
            requestCounts.urgentPendingRequests,
        },
        stock: {
          totalUnits,
          lowStockGroups,
          outOfStockGroups,
          bloodGroups,
        },
        recentRequests,
        recentStockMovements,
      },
    });
  } catch (error) {
    next(error);
  }
};
