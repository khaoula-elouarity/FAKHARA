import ContactMessage from "../models/ContactMessage.js";
import Order from "../models/Order.js";
import asyncHandler from "../utils/asyncHandler.js";

function hasPermission(admin, permission) {
  if (!admin) {
    return false;
  }

  if (admin.role === "superadmin") {
    return true;
  }

  return Array.isArray(admin.permissions)
    ? admin.permissions.includes(permission)
    : false;
}

export const getAdminNotificationCounts = asyncHandler(
  async (request, response) => {
    const canReadMessages = hasPermission(request.admin, "contacts:read");
    const canReadOrders = hasPermission(request.admin, "orders:read");

    const [messages, orders] = await Promise.all([
      canReadMessages
        ? ContactMessage.countDocuments({ status: "new" })
        : Promise.resolve(0),
      canReadOrders
        ? Order.countDocuments({ status: "pending", reviewedAt: null })
        : Promise.resolve(0),
    ]);

    response.json({
      success: true,
      counts: {
        messages,
        orders,
        total: messages + orders,
      },
    });
  }
);
