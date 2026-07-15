import { WinstonLoggerAdapter } from "@infra/winston/winston";
import { Logger } from "@domain/types/Common";
import { DbConnection } from "@infra/mongodb/db-connection";
import { RedisConnection } from "@infra/redis/client";
import { CryptAdapter } from "@infra/cryptography/CryptAdapter";
import { JWTAdapter } from "@infra/cryptography/JWTAdapter";
import { SolanaSignatureVerifier } from "@infra/cryptography/SolanaSignatureVerifier";
import { SolanaService } from "@infra/solana/SolanaService";
import { SocketServer } from "@infra/socketio/SocketServer";
import { QueueManager } from "@infra/bullmq/QueueManager";
import { Crypt } from "@domain/interfaces/cryptography/Crypt";
import { UserRepo } from "@adapters/repositories/UserRepo";
import { ContactRepo } from "@adapters/repositories/ContactRepo";
import { ChatRepo } from "@adapters/repositories/ChatRepo";
import { MessageRepo } from "@adapters/repositories/MessageRepo";
import { PaymentRequestRepo } from "@adapters/repositories/PaymentRequestRepo";
import { TransactionRepo } from "@adapters/repositories/TransactionRepo";
import { NotificationRepo } from "@adapters/repositories/NotificationRepo";
import { TokenCache } from "@adapters/cache/TokenCache";
import { Authenticate } from "@use-cases/auth/Authenticate";
import { RequestChallenge } from "@use-cases/auth/RequestChallenge";
import { VerifyChallenge } from "@use-cases/auth/VerifyChallenge";
import { RefreshSession } from "@use-cases/auth/RefreshSession";
import { CreateSession } from "@use-cases/auth/CreateSession";
import { Logout } from "@use-cases/auth/Logout";
import { CreateToken } from "@use-cases/auth/CreateToken";
import { VerifyToken } from "@use-cases/auth/VerifyToken";
import { FetchProfile } from "@use-cases/user/FetchProfile";
import { EditProfile } from "@use-cases/user/EditProfile";
import { SearchUsers } from "@use-cases/user/SearchUsers";
import { FetchUserByUsername } from "@use-cases/user/FetchUserByUsername";
import { FetchContacts } from "@use-cases/contact/FetchContacts";
import { AddContact } from "@use-cases/contact/AddContact";
import { RemoveContact } from "@use-cases/contact/RemoveContact";
import { FavoriteContact } from "@use-cases/contact/FavoriteContact";
import { BlockUser } from "@use-cases/contact/BlockUser";
import { FetchChats } from "@use-cases/chat/FetchChats";
import { FetchChat } from "@use-cases/chat/FetchChat";
import { CreateChat } from "@use-cases/chat/CreateChat";
import { SendMessage } from "@use-cases/message/SendMessage";
import { FetchMessages } from "@use-cases/message/FetchMessages";
import { EditMessage } from "@use-cases/message/EditMessage";
import { DeleteMessage } from "@use-cases/message/DeleteMessage";
import { ReactToMessage } from "@use-cases/message/ReactToMessage";
import { RemoveReaction } from "@use-cases/message/RemoveReaction";
import { PinMessage } from "@use-cases/message/PinMessage";
import { MarkMessagesRead } from "@use-cases/message/MarkMessagesRead";
import { RequestPayment } from "@use-cases/payment/RequestPayment";
import { SendPayment } from "@use-cases/payment/SendPayment";
import { PayPaymentRequest } from "@use-cases/payment/PayPaymentRequest";
import { RejectPaymentRequest } from "@use-cases/payment/RejectPaymentRequest";
import { CancelPaymentRequest } from "@use-cases/payment/CancelPaymentRequest";
import { FetchPaymentRequest } from "@use-cases/payment/FetchPaymentRequest";
import { ExpirePaymentRequests } from "@use-cases/payment/ExpirePaymentRequests";
import { FetchTransactions } from "@use-cases/transaction/FetchTransactions";
import { FetchTransaction } from "@use-cases/transaction/FetchTransaction";
import { CreateNotification } from "@use-cases/notification/CreateNotification";
import { FetchNotifications } from "@use-cases/notification/FetchNotifications";
import { MarkNotificationsRead } from "@use-cases/notification/MarkNotificationsRead";
import { RegisterDevice } from "@use-cases/device/RegisterDevice";
import { RemoveDevice } from "@use-cases/device/RemoveDevice";
import { AuthController } from "@adapters/controllers/AuthController";
import { UserController } from "@adapters/controllers/UserController";
import { ContactController } from "@adapters/controllers/ContactController";
import { ChatController } from "@adapters/controllers/ChatController";
import { MessageController } from "@adapters/controllers/MessageController";
import { PaymentController } from "@adapters/controllers/PaymentController";
import { TransactionController } from "@adapters/controllers/TransactionController";
import { NotificationController } from "@adapters/controllers/NotificationController";
import { DeviceController } from "@adapters/controllers/DeviceController";
import { TokenCacheInterface } from "@domain/interfaces/cache/TokenCacheInterface";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { ContactRepositoryInterface } from "@domain/interfaces/repositories/ContactRepositoryInterface";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { MessageRepositoryInterface } from "@domain/interfaces/repositories/MessageRepositoryInterface";
import { PaymentRequestRepositoryInterface } from "@domain/interfaces/repositories/PaymentRequestRepositoryInterface";
import { TransactionRepositoryInterface } from "@domain/interfaces/repositories/TransactionRepositoryInterface";
import { BlockchainServiceInterface } from "@domain/interfaces/services/BlockchainServiceInterface";
import { NotificationRepositoryInterface } from "@domain/interfaces/repositories/NotificationRepositoryInterface";
import { PushMessage, PushServiceInterface } from "@domain/interfaces/services/PushServiceInterface";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { SignatureVerifier } from "@domain/interfaces/cryptography/SignatureVerifier";

export class Container {
    private instances = new Map<string, any>();
    private factories = new Map<string, () => any>();

    register<T>(token: string, factory: () => T): void {
        this.factories.set(token, factory);
    }

    registerInstance<T>(token: string, instance: T): void {
        this.instances.set(token, instance);
    }

    resolve<T>(token: string): T {
        if (this.instances.has(token)) {
            return this.instances.get(token);
        }

        const factory = this.factories.get(token);
        if (!factory) {
            throw new Error(`No factory registered for token: ${token}`);
        }

        const instance = factory();
        this.instances.set(token, instance);
        return instance;
    }

    clear(): void {
        this.instances.clear();
        this.factories.clear();
    }
}

export function setupContainer(): Container {
    const container = new Container();

    // Infrastructure
    container.register<Logger>("Logger", () => new WinstonLoggerAdapter());

    container.register("Database", () => {
        return DbConnection.getInstance(container.resolve<Logger>("Logger"));
    });

    container.register("Cache", () => {
        return RedisConnection.getInstance(container.resolve<Logger>("Logger"));
    });

    container.register("Crypt", () => CryptAdapter.getInstance());
    container.register("JWT", () => JWTAdapter.getInstance(container.resolve<Crypt>("Crypt")));
    container.register<SignatureVerifier>("SignatureVerifier", () => SolanaSignatureVerifier.getInstance());
    container.register<BlockchainServiceInterface>("Blockchain", () => {
        return SolanaService.getInstance(container.resolve<Logger>("Logger"));
    });

    // TODO: Replace NoopPush with your real push adapter (e.g. FCMAdapter)
    container.register<PushServiceInterface>("Push", () => ({
        sendPush: async (message: PushMessage) => {
            container.resolve<Logger>("Logger").info("Push (noop):", {
                tokens: message.tokens.length,
                title: message.title,
            });
        },
    }));

    // Repositories
    container.register("UserRepo", () => new UserRepo(container.resolve<Logger>("Logger")));
    container.register("ContactRepo", () => new ContactRepo(container.resolve<Logger>("Logger")));
    container.register("ChatRepo", () => new ChatRepo(container.resolve<Logger>("Logger")));
    container.register("MessageRepo", () => new MessageRepo(container.resolve<Logger>("Logger")));
    container.register("PaymentRequestRepo", () => new PaymentRequestRepo(container.resolve<Logger>("Logger")));
    container.register("TransactionRepo", () => new TransactionRepo(container.resolve<Logger>("Logger")));
    container.register("NotificationRepo", () => new NotificationRepo(container.resolve<Logger>("Logger")));

    // Caches
    container.register("TokenCache", () => {
        return new TokenCache(container.resolve<Logger>("Logger"), container.resolve<RedisConnection>("Cache"));
    });

    // Realtime (initialized with the HTTP server in server.ts)
    container.register("Realtime", () => {
        return new SocketServer(
            container.resolve<Logger>("Logger"),
            container.resolve("AuthenticateUseCase"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
            container.resolve<RedisConnection>("Cache"),
        );
    });

    // Auth Use Cases
    container.register("AuthenticateUseCase", () => {
        return new Authenticate(
            container.resolve<Logger>("Logger"),
            container.resolve("JWT"),
            container.resolve<TokenCacheInterface>("TokenCache"),
        );
    });
    container.register("CreateSessionUseCase", () => {
        return new CreateSession(
            container.resolve<Logger>("Logger"),
            container.resolve("JWT"),
            container.resolve<TokenCacheInterface>("TokenCache"),
        );
    });
    container.register("RequestChallengeUseCase", () => {
        return new RequestChallenge(
            container.resolve<Logger>("Logger"),
            container.resolve<TokenCacheInterface>("TokenCache"),
            container.resolve<SignatureVerifier>("SignatureVerifier"),
        );
    });
    container.register("VerifyChallengeUseCase", () => {
        return new VerifyChallenge(
            container.resolve<Logger>("Logger"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
            container.resolve<TokenCacheInterface>("TokenCache"),
            container.resolve<SignatureVerifier>("SignatureVerifier"),
            container.resolve<CreateSession>("CreateSessionUseCase"),
        );
    });
    container.register("RefreshSessionUseCase", () => {
        return new RefreshSession(
            container.resolve<Logger>("Logger"),
            container.resolve<TokenCacheInterface>("TokenCache"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
            container.resolve<CreateSession>("CreateSessionUseCase"),
        );
    });
    container.register("LogoutUseCase", () => {
        return new Logout(container.resolve<Logger>("Logger"), container.resolve<TokenCacheInterface>("TokenCache"));
    });
    container.register("CreateTokenUseCase", () => {
        return new CreateToken(
            container.resolve<Logger>("Logger"),
            container.resolve<TokenCacheInterface>("TokenCache"),
        );
    });
    container.register("VerifyTokenUseCase", () => {
        return new VerifyToken(
            container.resolve<Logger>("Logger"),
            container.resolve<TokenCacheInterface>("TokenCache"),
        );
    });

    // User Use Cases
    container.register("FetchProfileUseCase", () => {
        return new FetchProfile(
            container.resolve<Logger>("Logger"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
        );
    });
    container.register("EditProfileUseCase", () => {
        return new EditProfile(
            container.resolve<Logger>("Logger"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
        );
    });
    container.register("SearchUsersUseCase", () => {
        return new SearchUsers(
            container.resolve<Logger>("Logger"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
        );
    });
    container.register("FetchUserByUsernameUseCase", () => {
        return new FetchUserByUsername(
            container.resolve<Logger>("Logger"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
        );
    });

    // Contact Use Cases
    container.register("FetchContactsUseCase", () => {
        return new FetchContacts(
            container.resolve<Logger>("Logger"),
            container.resolve<ContactRepositoryInterface>("ContactRepo"),
        );
    });
    container.register("AddContactUseCase", () => {
        return new AddContact(
            container.resolve<Logger>("Logger"),
            container.resolve<ContactRepositoryInterface>("ContactRepo"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
        );
    });
    container.register("RemoveContactUseCase", () => {
        return new RemoveContact(
            container.resolve<Logger>("Logger"),
            container.resolve<ContactRepositoryInterface>("ContactRepo"),
        );
    });
    container.register("FavoriteContactUseCase", () => {
        return new FavoriteContact(
            container.resolve<Logger>("Logger"),
            container.resolve<ContactRepositoryInterface>("ContactRepo"),
        );
    });
    container.register("BlockUserUseCase", () => {
        return new BlockUser(
            container.resolve<Logger>("Logger"),
            container.resolve<ContactRepositoryInterface>("ContactRepo"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
        );
    });

    // Chat Use Cases
    container.register("FetchChatsUseCase", () => {
        return new FetchChats(
            container.resolve<Logger>("Logger"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
        );
    });
    container.register("FetchChatUseCase", () => {
        return new FetchChat(
            container.resolve<Logger>("Logger"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
        );
    });
    container.register("CreateChatUseCase", () => {
        return new CreateChat(
            container.resolve<Logger>("Logger"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
            container.resolve<ContactRepositoryInterface>("ContactRepo"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
        );
    });

    // Notification Use Cases
    container.register("CreateNotificationUseCase", () => {
        return new CreateNotification(
            container.resolve<Logger>("Logger"),
            container.resolve<NotificationRepositoryInterface>("NotificationRepo"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
            container.resolve<PushServiceInterface>("Push"),
        );
    });
    container.register("FetchNotificationsUseCase", () => {
        return new FetchNotifications(
            container.resolve<Logger>("Logger"),
            container.resolve<NotificationRepositoryInterface>("NotificationRepo"),
        );
    });
    container.register("MarkNotificationsReadUseCase", () => {
        return new MarkNotificationsRead(
            container.resolve<Logger>("Logger"),
            container.resolve<NotificationRepositoryInterface>("NotificationRepo"),
        );
    });

    // Device Use Cases
    container.register("RegisterDeviceUseCase", () => {
        return new RegisterDevice(
            container.resolve<Logger>("Logger"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
        );
    });
    container.register("RemoveDeviceUseCase", () => {
        return new RemoveDevice(
            container.resolve<Logger>("Logger"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
        );
    });

    // Message Use Cases
    container.register("SendMessageUseCase", () => {
        return new SendMessage(
            container.resolve<Logger>("Logger"),
            container.resolve<MessageRepositoryInterface>("MessageRepo"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
            container.resolve<ContactRepositoryInterface>("ContactRepo"),
            container.resolve<CreateNotification>("CreateNotificationUseCase"),
            container.resolve<RealtimeServiceInterface>("Realtime"),
        );
    });
    container.register("FetchMessagesUseCase", () => {
        return new FetchMessages(
            container.resolve<Logger>("Logger"),
            container.resolve<MessageRepositoryInterface>("MessageRepo"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
        );
    });
    container.register("EditMessageUseCase", () => {
        return new EditMessage(
            container.resolve<Logger>("Logger"),
            container.resolve<MessageRepositoryInterface>("MessageRepo"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
            container.resolve<RealtimeServiceInterface>("Realtime"),
        );
    });
    container.register("DeleteMessageUseCase", () => {
        return new DeleteMessage(
            container.resolve<Logger>("Logger"),
            container.resolve<MessageRepositoryInterface>("MessageRepo"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
            container.resolve<RealtimeServiceInterface>("Realtime"),
        );
    });
    container.register("ReactToMessageUseCase", () => {
        return new ReactToMessage(
            container.resolve<Logger>("Logger"),
            container.resolve<MessageRepositoryInterface>("MessageRepo"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
            container.resolve<RealtimeServiceInterface>("Realtime"),
        );
    });
    container.register("RemoveReactionUseCase", () => {
        return new RemoveReaction(
            container.resolve<Logger>("Logger"),
            container.resolve<MessageRepositoryInterface>("MessageRepo"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
            container.resolve<RealtimeServiceInterface>("Realtime"),
        );
    });
    container.register("PinMessageUseCase", () => {
        return new PinMessage(
            container.resolve<Logger>("Logger"),
            container.resolve<MessageRepositoryInterface>("MessageRepo"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
            container.resolve<RealtimeServiceInterface>("Realtime"),
        );
    });
    container.register("MarkMessagesReadUseCase", () => {
        return new MarkMessagesRead(
            container.resolve<Logger>("Logger"),
            container.resolve<MessageRepositoryInterface>("MessageRepo"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
            container.resolve<RealtimeServiceInterface>("Realtime"),
        );
    });

    // Payment Use Cases
    container.register("RequestPaymentUseCase", () => {
        return new RequestPayment(
            container.resolve<Logger>("Logger"),
            container.resolve<PaymentRequestRepositoryInterface>("PaymentRequestRepo"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
            container.resolve<ContactRepositoryInterface>("ContactRepo"),
            container.resolve<CreateNotification>("CreateNotificationUseCase"),
            container.resolve<RealtimeServiceInterface>("Realtime"),
            container.resolve<MessageRepositoryInterface>("MessageRepo"),
        );
    });
    container.register("SendPaymentUseCase", () => {
        return new SendPayment(
            container.resolve<Logger>("Logger"),
            container.resolve<TransactionRepositoryInterface>("TransactionRepo"),
            container.resolve<ChatRepositoryInterface>("ChatRepo"),
            container.resolve<ContactRepositoryInterface>("ContactRepo"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
            container.resolve<BlockchainServiceInterface>("Blockchain"),
            container.resolve<CreateNotification>("CreateNotificationUseCase"),
            container.resolve<RealtimeServiceInterface>("Realtime"),
            container.resolve<MessageRepositoryInterface>("MessageRepo"),
        );
    });
    container.register("PayPaymentRequestUseCase", () => {
        return new PayPaymentRequest(
            container.resolve<Logger>("Logger"),
            container.resolve<PaymentRequestRepositoryInterface>("PaymentRequestRepo"),
            container.resolve<TransactionRepositoryInterface>("TransactionRepo"),
            container.resolve<ContactRepositoryInterface>("ContactRepo"),
            container.resolve<UserRepositoryInterface>("UserRepo"),
            container.resolve<BlockchainServiceInterface>("Blockchain"),
            container.resolve<CreateNotification>("CreateNotificationUseCase"),
            container.resolve<RealtimeServiceInterface>("Realtime"),
        );
    });
    container.register("RejectPaymentRequestUseCase", () => {
        return new RejectPaymentRequest(
            container.resolve<Logger>("Logger"),
            container.resolve<PaymentRequestRepositoryInterface>("PaymentRequestRepo"),
            container.resolve<CreateNotification>("CreateNotificationUseCase"),
            container.resolve<RealtimeServiceInterface>("Realtime"),
        );
    });
    container.register("CancelPaymentRequestUseCase", () => {
        return new CancelPaymentRequest(
            container.resolve<Logger>("Logger"),
            container.resolve<PaymentRequestRepositoryInterface>("PaymentRequestRepo"),
            container.resolve<RealtimeServiceInterface>("Realtime"),
        );
    });
    container.register("FetchPaymentRequestUseCase", () => {
        return new FetchPaymentRequest(
            container.resolve<Logger>("Logger"),
            container.resolve<PaymentRequestRepositoryInterface>("PaymentRequestRepo"),
        );
    });
    container.register("ExpirePaymentRequestsUseCase", () => {
        return new ExpirePaymentRequests(
            container.resolve<Logger>("Logger"),
            container.resolve<PaymentRequestRepositoryInterface>("PaymentRequestRepo"),
            container.resolve<RealtimeServiceInterface>("Realtime"),
        );
    });

    // Queues (initialized in server.ts)
    container.register("Queues", () => {
        return new QueueManager(
            container.resolve<Logger>("Logger"),
            container.resolve<ExpirePaymentRequests>("ExpirePaymentRequestsUseCase"),
        );
    });

    // Transaction Use Cases
    container.register("FetchTransactionsUseCase", () => {
        return new FetchTransactions(
            container.resolve<Logger>("Logger"),
            container.resolve<TransactionRepositoryInterface>("TransactionRepo"),
        );
    });
    container.register("FetchTransactionUseCase", () => {
        return new FetchTransaction(
            container.resolve<Logger>("Logger"),
            container.resolve<TransactionRepositoryInterface>("TransactionRepo"),
        );
    });

    // Controllers
    container.register("AuthController", () => {
        const logger = container.resolve<Logger>("Logger");
        return new AuthController(
            logger,
            container.resolve("AuthenticateUseCase"),
            container.resolve("RequestChallengeUseCase"),
            container.resolve("VerifyChallengeUseCase"),
            container.resolve("RefreshSessionUseCase"),
            container.resolve("LogoutUseCase"),
        );
    });
    container.register("UserController", () => {
        const logger = container.resolve<Logger>("Logger");
        return new UserController(
            logger,
            container.resolve("FetchProfileUseCase"),
            container.resolve("EditProfileUseCase"),
            container.resolve("SearchUsersUseCase"),
            container.resolve("FetchUserByUsernameUseCase"),
        );
    });
    container.register("ContactController", () => {
        const logger = container.resolve<Logger>("Logger");
        return new ContactController(
            logger,
            container.resolve("FetchContactsUseCase"),
            container.resolve("AddContactUseCase"),
            container.resolve("RemoveContactUseCase"),
            container.resolve("FavoriteContactUseCase"),
            container.resolve("BlockUserUseCase"),
        );
    });
    container.register("ChatController", () => {
        const logger = container.resolve<Logger>("Logger");
        return new ChatController(
            logger,
            container.resolve("FetchChatsUseCase"),
            container.resolve("FetchChatUseCase"),
            container.resolve("CreateChatUseCase"),
        );
    });
    container.register("MessageController", () => {
        const logger = container.resolve<Logger>("Logger");
        return new MessageController(
            logger,
            container.resolve("SendMessageUseCase"),
            container.resolve("FetchMessagesUseCase"),
            container.resolve("EditMessageUseCase"),
            container.resolve("DeleteMessageUseCase"),
            container.resolve("ReactToMessageUseCase"),
            container.resolve("RemoveReactionUseCase"),
            container.resolve("PinMessageUseCase"),
            container.resolve("MarkMessagesReadUseCase"),
        );
    });
    container.register("PaymentController", () => {
        const logger = container.resolve<Logger>("Logger");
        return new PaymentController(
            logger,
            container.resolve("RequestPaymentUseCase"),
            container.resolve("SendPaymentUseCase"),
            container.resolve("PayPaymentRequestUseCase"),
            container.resolve("RejectPaymentRequestUseCase"),
            container.resolve("CancelPaymentRequestUseCase"),
            container.resolve("FetchPaymentRequestUseCase"),
        );
    });
    container.register("TransactionController", () => {
        const logger = container.resolve<Logger>("Logger");
        return new TransactionController(
            logger,
            container.resolve("FetchTransactionsUseCase"),
            container.resolve("FetchTransactionUseCase"),
        );
    });
    container.register("NotificationController", () => {
        const logger = container.resolve<Logger>("Logger");
        return new NotificationController(
            logger,
            container.resolve("FetchNotificationsUseCase"),
            container.resolve("MarkNotificationsReadUseCase"),
        );
    });
    container.register("DeviceController", () => {
        const logger = container.resolve<Logger>("Logger");
        return new DeviceController(
            logger,
            container.resolve("RegisterDeviceUseCase"),
            container.resolve("RemoveDeviceUseCase"),
        );
    });

    return container;
}
