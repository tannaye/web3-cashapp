import { Container } from "@main/config/container";
import { Logger } from "@domain/types/Common";
import express, { Express, Request, Response, NextFunction, json } from "express";
import cors from "cors";
import swaggerUi from "swagger-ui-express";
import { openApiDocument } from "@infra/swagger/openapi";
import authRoutes from "@main/routes/auth-routes";
import userRoutes from "@main/routes/user-routes";
import contactRoutes from "@main/routes/contact-routes";
import chatRoutes from "@main/routes/chat-routes";
import messageRoutes from "@main/routes/message-routes";
import paymentRoutes from "@main/routes/payment-routes";
import transactionRoutes from "@main/routes/transaction-routes";
import notificationRoutes from "@main/routes/notification-routes";
import deviceRoutes from "@main/routes/device-routes";
import { apiLimiter } from "@main/middlewares/rate-limiter";

export class App {
    private readonly app: Express;
    private readonly logger: Logger;

    constructor(private readonly container: Container) {
        this.app = express();
        this.logger = this.container.resolve<Logger>("Logger");
    }

    async initialize(): Promise<void> {
        this.setupMiddleware();
        this.setupRoutes();
        this.setupErrorHandling();
        this.logger.info("Application initialized successfully");
    }

    private setupMiddleware(): void {
        this.app.use(json());
        this.app.use(cors({ origin: "*" }));

        // Interactive API docs — mounted before the res.type("json") default
        // below so the UI's HTML/CSS/JS keep their own content types.
        this.app.use("/docs", swaggerUi.serve, swaggerUi.setup(openApiDocument));
        this.app.get("/docs.json", (_req: Request, res: Response) => {
            res.json(openApiDocument);
        });

        this.app.use((req: Request, res: Response, next: NextFunction) => {
            res.type("json");
            next();
        });

        this.app.use((req: Request, res: Response, next: NextFunction) => {
            this.logger.info(`Request: ${req.method} ${req.url}`);
            next();
        });

        this.app.get("/health", (_req: Request, res: Response) => {
            res.status(200).json({ message: "Server is running", error: false });
        });

        this.app.get("/", (_req: Request, res: Response) => {
            res.json({ message: "Hi stranger", error: false });
        });
    }

    private setupRoutes(): void {
        const apiRouter = express.Router();
        apiRouter.use(apiLimiter);

        apiRouter.use("/auth", authRoutes(this.logger, this.container.resolve("AuthController")));

        apiRouter.use(
            "/users",
            userRoutes(this.logger, this.container.resolve("AuthController"), this.container.resolve("UserController")),
        );

        apiRouter.use(
            "/contacts",
            contactRoutes(
                this.logger,
                this.container.resolve("AuthController"),
                this.container.resolve("ContactController"),
            ),
        );

        apiRouter.use(
            "/chats",
            chatRoutes(this.logger, this.container.resolve("AuthController"), this.container.resolve("ChatController")),
        );

        apiRouter.use(
            "/messages",
            messageRoutes(
                this.logger,
                this.container.resolve("AuthController"),
                this.container.resolve("MessageController"),
            ),
        );

        apiRouter.use(
            "/payments",
            paymentRoutes(
                this.logger,
                this.container.resolve("AuthController"),
                this.container.resolve("PaymentController"),
            ),
        );

        apiRouter.use(
            "/transactions",
            transactionRoutes(
                this.logger,
                this.container.resolve("AuthController"),
                this.container.resolve("TransactionController"),
            ),
        );

        apiRouter.use(
            "/notifications",
            notificationRoutes(
                this.logger,
                this.container.resolve("AuthController"),
                this.container.resolve("NotificationController"),
            ),
        );

        apiRouter.use(
            "/devices",
            deviceRoutes(
                this.logger,
                this.container.resolve("AuthController"),
                this.container.resolve("DeviceController"),
            ),
        );

        // Mount all routes under /api
        this.app.use("/api", apiRouter);

        this.app.use((_req: Request, res: Response) => {
            res.status(404).json({ error: true, message: "Endpoint not found" });
        });
    }

    private setupErrorHandling(): void {
        this.app.use((error: Error, req: Request, res: Response, _next: NextFunction) => {
            this.logger.error("Unhandled error", {
                error: error.message,
                stack: error.stack,
                url: req.url,
                method: req.method,
            });
            res.status(500).json({ error: true, message: "Internal server error" });
        });
    }

    getApp(): Express {
        return this.app;
    }
}
