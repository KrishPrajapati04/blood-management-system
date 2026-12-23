import { expect, it, vi } from "vitest";
import api from "./api";
import { restockBlood, updateMinimumUnits } from "./stockService";

vi.mock("./api", () => ({ default: { patch: vi.fn() } }));

it("encodes O+ in stock write URLs", async () => {
  api.patch.mockResolvedValue({ data: { data: { stock: { bloodGroup: "O+" } } } });
  await restockBlood("O+", 3);
  expect(api.patch).toHaveBeenCalledWith("/stocks/O%2B/restock", { unitsToAdd: 3 });
  await updateMinimumUnits("O+", 0);
  expect(api.patch).toHaveBeenCalledWith("/stocks/O%2B/minimum-units", { minimumUnits: 0 });
});
