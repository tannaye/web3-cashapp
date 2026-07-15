import { Logger } from "@domain/types/Common";
import { AuthController } from "@adapters/controllers/AuthController";
import { NotificationController } from "@adapters/controllers/NotificationController";
import { Router } from "express";
import { AuthMiddleware } from "@main/middlewares/auth-middleware";
import { expressRouteAdapter } from "@main/adapters/express-route-adapter";

export default (
    logger: Logger,
    authController: AuthController,
    notificationController: NotificationController,
): Router => {
    const router = Router();
    const authMiddleware = new AuthMiddleware(logger, authController);

    // Protected routes
    router.use(authMiddleware.authenticate);

    router.get("/", expressRouteAdapter(notificationController.fetchNotifications.bind(notificationController)));
    router.patch(
        "/read",
        expressRouteAdapter(notificationController.markNotificationsRead.bind(notificationController)),
    );

    return router;
};
