import { Logger } from "@domain/types/Common";
import { AuthController } from "@adapters/controllers/AuthController";
import { TransactionController } from "@adapters/controllers/TransactionController";
import { Router } from "express";
import { AuthMiddleware } from "@main/middlewares/auth-middleware";
import { expressRouteAdapter } from "@main/adapters/express-route-adapter";

export default (
    logger: Logger,
    authController: AuthController,
    transactionController: TransactionController,
): Router => {
    const router = Router();
    const authMiddleware = new AuthMiddleware(logger, authController);

    // Protected routes
    router.use(authMiddleware.authenticate);

    router.get("/", expressRouteAdapter(transactionController.fetchTransactions.bind(transactionController)));
    router.get("/:signature", expressRouteAdapter(transactionController.fetchTransaction.bind(transactionController)));

    return router;
};
