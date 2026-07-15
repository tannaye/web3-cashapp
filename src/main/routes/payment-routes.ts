import { Logger } from "@domain/types/Common";
import { AuthController } from "@adapters/controllers/AuthController";
import { PaymentController } from "@adapters/controllers/PaymentController";
import { Router } from "express";
import { AuthMiddleware } from "@main/middlewares/auth-middleware";
import { expressRouteAdapter } from "@main/adapters/express-route-adapter";

export default (logger: Logger, authController: AuthController, paymentController: PaymentController): Router => {
    const router = Router();
    const authMiddleware = new AuthMiddleware(logger, authController);

    // Protected routes
    router.use(authMiddleware.authenticate);

    router.post("/request", expressRouteAdapter(paymentController.requestPayment.bind(paymentController)));
    router.post("/send", expressRouteAdapter(paymentController.sendPayment.bind(paymentController)));
    router.get("/:id", expressRouteAdapter(paymentController.fetchPaymentRequest.bind(paymentController)));
    router.patch("/:id/pay", expressRouteAdapter(paymentController.payPaymentRequest.bind(paymentController)));
    router.patch("/:id/reject", expressRouteAdapter(paymentController.rejectPaymentRequest.bind(paymentController)));
    router.patch("/:id/cancel", expressRouteAdapter(paymentController.cancelPaymentRequest.bind(paymentController)));

    return router;
};
