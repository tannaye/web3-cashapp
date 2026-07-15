import "module-alias/register";
import { createServer } from "node:http";
import { App } from "./app";
import { setupContainer } from "@main/config/container";
import process from "node:process";
import { DbConnection } from "@infra/mongodb/db-connection";
import { Logger } from "@domain/types/Common";
import { RedisConnection } from "@infra/redis/client";
import { SocketServer } from "@infra/socketio/SocketServer";
import { QueueManager } from "@infra/bullmq/QueueManager";
import { initRateLimiterStore } from "@main/middlewares/rate-limiter";

const start = async () => {
    const container = setupContainer();
    const app = new App(container);

    const logger = container.resolve<Logger>("Logger");
    const db = container.resolve<DbConnection>("Database");
    const cache = container.resolve<RedisConnection>("Cache");

    try {
        await db.connect();
    } catch (e) {
        logger.error("error connecting to database", e);
        process.exit(1);
    }

    try {
        await cache.connect();
    } catch (e) {
        logger.error("error connecting to redis", e);
        process.exit(1);
    }

    // Rate-limit counters live in Redis (shared across instances/restarts).
    const redisClient = await cache.getClient();
    initRateLimiterStore((...args: string[]) => redisClient.sendCommand(args));

    await app.initialize();
    const httpServer = createServer(app.getApp());

    // Socket.IO shares the HTTP server (same port, same auth).
    await container.resolve<SocketServer>("Realtime").initialize(httpServer);

    // Background jobs (payment-request expiry sweep, etc.).
    try {
        await container.resolve<QueueManager>("Queues").initialize();
    } catch (e) {
        logger.error("error initializing queues", e);
        process.exit(1);
    }

    const port = process.env.PORT || 3000;

    httpServer
        .listen(port, () => {
            logger.info(`
      ################################################
      🚀  Server listening on port: ${port} 🚀
      ################################################
    `);
        })
        .on("error", async err => {
            logger.error("server error", err);
            await db.disconnect();
            process.exit(1);
        });
};

start()
    .then(() => console.info("Starting server..."))
    .catch(err => {
        console.error("startup failed", err);
        process.exit(1);
    });
