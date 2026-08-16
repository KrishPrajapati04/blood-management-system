import BloodStock from "../models/BloodStock.js";
import { BLOOD_GROUPS } from "../constants/bloodGroups.js";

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
  try {
    const { bloodGroup } = req.params;
    const { unitsToAdd } = req.validatedBody;

    if (!BLOOD_GROUPS.includes(bloodGroup)) {
      return res.status(400).json({
        success: false,
        message: "Invalid blood group",
      });
    }

    const stock = await BloodStock.findOneAndUpdate(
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
      }
    );

    if (!stock) {
      return res.status(404).json({
        success: false,
        message: "Blood stock record not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: `${bloodGroup} stock restocked successfully`,
      data: {
        stock,
      },
    });
  } catch (error) {
    next(error);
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