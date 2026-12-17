import type { RoleValue } from "./constants";

export type Action = "editCompany" | "manageTeam" | "editBuildings" | "editFlats" | "viewBuyers";

const ALLOWED: Record<Action, readonly RoleValue[]> = {
  editCompany: ["OWNER"],
  manageTeam: ["OWNER"],
  editBuildings: ["OWNER", "ADMIN"],
  editFlats: ["OWNER", "ADMIN", "SALES"],
  viewBuyers: ["OWNER", "ADMIN", "SALES"],
};

export const can = (role: RoleValue, action: Action) => ALLOWED[action].includes(role);
