import mongoose from "mongoose";

import BloodStock from "../models/BloodStock.js";
import { BLOOD_GROUPS } from "../constants/bloodGroups.js";
import StockMovement from "../models/StockMovement.js";
import {
  createStockShortageNotifications,
} from "../utils/adminNotifications.js";

export const getAllBloodStock = async (req, res, next) => {
  try {
    const stocks = await BloodStock.find({});

    const stockByBloodGroup = new Map(
      stocks.map((stock) => [
        stock.bloodGroup,
        stock,
      ])
    );

    const orderedStocks = BLOOD_GROUPS
      .map((bloodGroup) =>
        stockByBloodGroup.get(bloodGroup)
      )
      .filter(Boolean);

    return res.status(200).json({
      success: true,
      data: {
        count: orderedStocks.length,
        stocks: orderedStocks,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const restockBloodStock = async (req, res, next) => {
  const session = await mongoose.startSession();

  try {
    const { bloodGroup } = req.params;
    const { unitsToAdd } = req.validatedBody;

    if (!BLOOD_GROUPS.includes(bloodGroup)) {
      return res.status(400).json({
        success: false,
        message: "Invalid blood group",
      });
    }

    let updatedStock;
    let movement;

    await session.withTransaction(async () => {
      const previousStock =
        await BloodStock.findOne({
          bloodGroup,
        }).session(session);

      updatedStock = await BloodStock.findOneAndUpdate(
        {
          bloodGroup,
        },
        {
          $inc: {
            units: unitsToAdd,
          },
          $set: {
            lastRestockedAt: new Date(),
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
        const error = new Error(
          "Blood stock record not found"
        );

        error.statusCode = 404;

        throw error;
      }

      const createdMovements =
        await StockMovement.create(
          [
            {
              bloodGroup,
              type: "RESTOCK",
              direction: "IN",
              units: unitsToAdd,
              balanceAfter: updatedStock.units,
              performedBy: req.user._id,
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
    });

    return res.status(200).json({
      success: true,
      message: `${bloodGroup} stock restocked successfully`,
      data: {
        stock: updatedStock,
        movement,
      },
    });
  } catch (error) {
    if (error.statusCode === 404) {
      return res.status(404).json({
        success: false,
        message: error.message,
      });
    }

    next(error);
  } finally {
    await session.endSession();
  }
};

export const updateMinimumUnits = async (req, res, next) => {
  try {
    const { bloodGroup } = req.params;
    const { minimumUnits } = req.validatedBody;

    if (!BLOOD_GROUPS.includes(bloodGroup)) {
      return res.status(400).json({
        success: false,
        message: "Invalid blood group",
      });
    }

    const previousStock =
      await BloodStock.findOne({
        bloodGroup,
      });

    const stock = await BloodStock.findOneAndUpdate(
      {
        bloodGroup,
      },
      {
        $set: {
          minimumUnits,
          lastUpdatedBy: req.user._id,
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!stock) {
      return res.status(404).json({
        success: false,
        message: "Blood stock record not found",
      });
    }

    await createStockShortageNotifications(
      previousStock,
      stock
    );

    return res.status(200).json({
      success: true,
      message: `${bloodGroup} minimum stock threshold updated successfully`,
      data: {
        stock,
      },
    });
  } catch (error) {
    next(error);
  }
};

export const getStockMovements = async (
  req,
  res,
  next
) => {
  try {
    const {
      page,
      limit,
      bloodGroup,
      type,
      direction,
    } = req.validatedQuery;

    const filter = {};

    if (bloodGroup) {
      filter.bloodGroup = bloodGroup;
    }

    if (type) {
      filter.type = type;
    }

    if (direction) {
      filter.direction = direction;
    }

    const skip = (page - 1) * limit;

    const [movements, total] = await Promise.all([
      StockMovement.find(filter)
        .sort({
          createdAt: -1,
          _id: -1,
        })
        .skip(skip)
        .limit(limit)
        .populate({
          path: "performedBy",
          select: "name email role",
        }),

      StockMovement.countDocuments(filter),
    ]);

    const totalPages = Math.ceil(total / limit);

    return res.status(200).json({
      success: true,
      data: {
        movements,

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