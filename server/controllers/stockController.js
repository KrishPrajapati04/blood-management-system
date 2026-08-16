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