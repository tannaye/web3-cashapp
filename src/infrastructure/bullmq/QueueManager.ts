import { Queue, Worker } from "bullmq";
import IORedis from "ioredis";
import { Logger } from "@domain/types/Common";
import { ExpirePaymentRequests } from "@use-cases/payment/ExpirePaymentRequests";
import env from "@infra/config/env";

const QUEUE_NAME = "app-jobs";

export const jobNames = {
    expirePaymentRequests: "expire-payment-requests",
} as const;

/**
 * Owns the BullMQ queue + worker pair. Repeatable jobs are registered with
 * upsertJobScheduler, so redeploys update schedules instead of duplicating
 * them. Queue and worker use separate Redis connections — the worker's is
 * blocking (BullMQ requirement: maxRetriesPerRequest must be null).
 */
export class QueueManager {
    private queue?: Queue;
    private worker?: Worker;
    private queueConnection?: IORedis;
    private workerConnection?: IORedis;

    constructor(
        private readonly logger: Logger,
        private readonly expirePaymentRequests: ExpirePaymentRequests,
    ) {}

    async initialize(): Promise<void> {
        this.queueConnection = new IORedis(env.redisURI, { maxRetriesPerRequest: null });
        this.workerConnection = new IORedis(env.redisURI, { maxRetriesPerRequest: null });

        this.queue = new Queue(QUEUE_NAME, { connection: this.queueConnection });

        this.worker = new Worker(QUEUE_NAME, async job => this.handle(job.name, job.data), {
            connection: this.workerConnection,
        });

        this.worker.on("failed", (job, error) => {
            this.logger.error("Job failed", { job: job?.name, error: error.message });
        });

        // Repeatable sweep: proactively expires overdue pending payment requests.
        await this.queue.upsertJobScheduler(
            "payment-expiry-sweep",
            { every: env.paymentExpirySweepSeconds * 1000 },
            { name: jobNames.expirePaymentRequests },
        );

        this.logger.info("BullMQ initialized", { queue: QUEUE_NAME });
    }

    private async handle(name: string, _data: Record<string, any>): Promise<unknown> {
        switch (name) {
            case jobNames.expirePaymentRequests:
                return this.expirePaymentRequests.execute();
            default:
                this.logger.warn("Unknown job", { name });
                return undefined;
        }
    }

    async close(): Promise<void> {
        await this.worker?.close();
        await this.queue?.close();
        this.queueConnection?.disconnect();
        this.workerConnection?.disconnect();
    }
}
