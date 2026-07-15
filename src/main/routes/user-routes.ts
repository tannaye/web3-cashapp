import { Logger } from "@domain/types/Common";
import { AuthController } from "@adapters/controllers/AuthController";
import { UserController } from "@adapters/controllers/UserController";
import { Router } from "express";
import { AuthMiddleware } from "@main/middlewares/auth-middleware";
import { expressRouteAdapter } from "@main/adapters/express-route-adapter";

export default (logger: Logger, authController: AuthController, userController: UserController): Router => {
    const router = Router();
    const authMiddleware = new AuthMiddleware(logger, authController);

    // Protected routes
    router.use(authMiddleware.authenticate);

    router.get("/me", expressRouteAdapter(userController.fetchMe.bind(userController)));
    router.patch("/profile", expressRouteAdapter(userController.editProfile.bind(userController)));
    router.get("/search", expressRouteAdapter(userController.searchUsers.bind(userController)));
    router.get("/:username", expressRouteAdapter(userController.fetchUserByUsername.bind(userController)));

    return router;
};
