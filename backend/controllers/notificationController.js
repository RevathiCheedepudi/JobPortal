import Notification from "../models/notificationModel.js";
import { catchAsyncErrors } from "../middlewares/catchAsyncError.js";

export const getMyNotifications = catchAsyncErrors(async (req, res) => {

  const notifications = await Notification.find({
    userId: req.user._id
  }).sort({ createdAt: -1 });

  res.status(200).json({
    success: true,
    notifications
  });

});