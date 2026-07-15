export interface PushMessage {
    tokens: string[];
    title: string;
    body: string;
    data?: Record<string, any>;
}

/** Port for delivering push notifications to a user's registered devices. */
export interface PushServiceInterface {
    sendPush(message: PushMessage): Promise<void>;
}
