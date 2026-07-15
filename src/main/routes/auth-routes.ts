import { Logger } from "@domain/types/Common";
import { AuthController } from "@adapters/controllers/AuthController";
import { Router } from "express";
import { AuthMiddleware } from "@main/middlewares/auth-middleware";
import { expressRouteAdapter } from "@main/adapters/express-route-adapter";
import { authLimiter } from "@main/middlewares/rate-limiter";

export default (logger: Logger, authController: AuthController): Router => {
    const router = Router();
    const authMiddleware = new AuthMiddleware(logger, authController);

    router.post("/challenge", authLimiter, expressRouteAdapter(authController.requestChallenge.bind(authController)));
    router.post("/verify", authLimiter, expressRouteAdapter(authController.verifyChallenge.bind(authController)));
    router.post("/refresh", authLimiter, expressRouteAdapter(authController.refreshSession.bind(authController)));

    // Protected routes
    router.post(
        "/logout",
        authMiddleware.authenticate,
        expressRouteAdapter(authController.logout.bind(authController)),
    );

    return router;
};
