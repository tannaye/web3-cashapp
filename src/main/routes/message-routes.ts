import { Logger } from "@domain/types/Common";
import { AuthController } from "@adapters/controllers/AuthController";
import { MessageController } from "@adapters/controllers/MessageController";
import { Router } from "express";
import { AuthMiddleware } from "@main/middlewares/auth-middleware";
import { expressRouteAdapter } from "@main/adapters/express-route-adapter";

export default (logger: Logger, authController: AuthController, messageController: MessageController): Router => {
    const router = Router();
    const authMiddleware = new AuthMiddleware(logger, authController);

    // Protected routes
    router.use(authMiddleware.authenticate);

    router.post("/", expressRouteAdapter(messageController.sendMessage.bind(messageController)));
    router.get("/:chatId", expressRouteAdapter(messageController.fetchMessages.bind(messageController)));
    router.patch("/:chatId/read", expressRouteAdapter(messageController.markMessagesRead.bind(messageController)));
    router.patch("/:id", expressRouteAdapter(messageController.editMessage.bind(messageController)));
    router.delete("/:id", expressRouteAdapter(messageController.deleteMessage.bind(messageController)));
    router.post("/:id/reactions", expressRouteAdapter(messageController.reactToMessage.bind(messageController)));
    router.delete("/:id/reactions", expressRouteAdapter(messageController.removeReaction.bind(messageController)));
    router.patch("/:id/pin", expressRouteAdapter(messageController.pinMessage.bind(messageController)));

    return router;
};
