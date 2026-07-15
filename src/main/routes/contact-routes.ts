import { Logger } from "@domain/types/Common";
import { AuthController } from "@adapters/controllers/AuthController";
import { ContactController } from "@adapters/controllers/ContactController";
import { Router } from "express";
import { AuthMiddleware } from "@main/middlewares/auth-middleware";
import { expressRouteAdapter } from "@main/adapters/express-route-adapter";

export default (logger: Logger, authController: AuthController, contactController: ContactController): Router => {
    const router = Router();
    const authMiddleware = new AuthMiddleware(logger, authController);

    // Protected routes
    router.use(authMiddleware.authenticate);

    router.get("/", expressRouteAdapter(contactController.fetchContacts.bind(contactController)));
    router.post("/", expressRouteAdapter(contactController.addContact.bind(contactController)));
    router.post("/block", expressRouteAdapter(contactController.blockUser.bind(contactController)));
    router.post("/unblock", expressRouteAdapter(contactController.unblockUser.bind(contactController)));
    router.delete("/:id", expressRouteAdapter(contactController.removeContact.bind(contactController)));
    router.patch("/:id/favorite", expressRouteAdapter(contactController.favoriteContact.bind(contactController)));

    return router;
};
