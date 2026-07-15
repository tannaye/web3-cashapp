import { Logger } from "@domain/types/Common";
import { AuthController } from "@adapters/controllers/AuthController";
import { ChatController } from "@adapters/controllers/ChatController";
import { Router } from "express";
import { AuthMiddleware } from "@main/middlewares/auth-middleware";
import { expressRouteAdapter } from "@main/adapters/express-route-adapter";

export default (logger: Logger, authController: AuthController, chatController: ChatController): Router => {
    const router = Router();
    const authMiddleware = new AuthMiddleware(logger, authController);

    // Protected routes
    router.use(authMiddleware.authenticate);

    router.get("/", expressRouteAdapter(chatController.fetchChats.bind(chatController)));
    router.post("/", expressRouteAdapter(chatController.createChat.bind(chatController)));
    router.get("/:id", expressRouteAdapter(chatController.fetchChat.bind(chatController)));

    return router;
};
