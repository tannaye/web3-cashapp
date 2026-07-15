import { Logger } from "@domain/types/Common";
import { AuthController } from "@adapters/controllers/AuthController";
import { DeviceController } from "@adapters/controllers/DeviceController";
import { Router } from "express";
import { AuthMiddleware } from "@main/middlewares/auth-middleware";
import { expressRouteAdapter } from "@main/adapters/express-route-adapter";

export default (logger: Logger, authController: AuthController, deviceController: DeviceController): Router => {
    const router = Router();
    const authMiddleware = new AuthMiddleware(logger, authController);

    // Protected routes
    router.use(authMiddleware.authenticate);

    router.post("/register", expressRouteAdapter(deviceController.registerDevice.bind(deviceController)));
    router.delete("/:id", expressRouteAdapter(deviceController.removeDevice.bind(deviceController)));

    return router;
};
