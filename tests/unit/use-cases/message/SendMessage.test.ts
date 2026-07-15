import { SendMessage } from "@use-cases/message/SendMessage";
import { CreateNotification } from "@use-cases/notification/CreateNotification";
import { Chat } from "@domain/entities/Chat";
import { Message, messageType } from "@domain/entities/Message";
import { realtimeEvents } from "@domain/types/RealtimeEvents";
import BadRequestError from "@domain/errors/BadRequestError";
import ForbiddenError from "@domain/errors/ForbiddenError";
import NotFoundError from "@domain/errors/NotFoundError";
import { mockCreateNotification, mockLogger, mockRealtime } from "../../../helpers/mocks";

const SENDER = "aaaaaaaaaaaaaaaaaaaaaaaa";
const RECEIVER = "bbbbbbbbbbbbbbbbbbbbbbbb";
const CHAT_ID = "cccccccccccccccccccccccc";

const chat = (): Chat => new Chat({ id: CHAT_ID, created_at: new Date(), participants: [SENDER, RECEIVER] } as any);

const message = (props: Partial<Message> = {}): Message =>
    new Message({
        id: "dddddddddddddddddddddddd",
        created_at: new Date(),
        chat: CHAT_ID,
        sender: SENDER,
        type: messageType.text,
        text: "hello",
        reactions: [],
        deleted_for_everyone: false,
        pinned: false,
        ...props,
    } as any);

describe("SendMessage", () => {
    const messageRepo = {
        createMessage: jest.fn(),
        getMessageById: jest.fn(),
        editMessage: jest.fn(),
        listMessages: jest.fn(),
        markRead: jest.fn(),
        setReaction: jest.fn(),
        removeReaction: jest.fn(),
        deleteForUser: jest.fn(),
    };
    const chatRepo = {
        createChat: jest.fn(),
        getChatById: jest.fn(),
        getChatByUsers: jest.fn(),
        listChats: jest.fn(),
        setLastMessage: jest.fn(),
        resetUnread: jest.fn(),
        updateLastMessageSnapshot: jest.fn(),
    };
    const contactRepo = { isBlocked: jest.fn(), touchInteraction: jest.fn() } as any;
    const realtime = mockRealtime();
    const createNotification = mockCreateNotification();

    const useCase = new SendMessage(
        mockLogger(),
        messageRepo,
        chatRepo,
        contactRepo,
        createNotification as unknown as CreateNotification,
        realtime,
    );

    const request = { sender_id: SENDER, chat_id: CHAT_ID, text: "hello" };

    beforeEach(() => {
        jest.clearAllMocks();
        chatRepo.getChatById.mockResolvedValue(chat());
        contactRepo.isBlocked.mockResolvedValue(false);
        messageRepo.createMessage.mockResolvedValue(message());
    });

    it("creates the message, updates the chat snapshot, recents, realtime, and notification", async () => {
        const res = await useCase.execute(request);

        expect(res.text).toBe("hello");
        expect(chatRepo.setLastMessage).toHaveBeenCalledWith(
            CHAT_ID,
            expect.objectContaining({ id: res.id, type: messageType.text }),
            RECEIVER,
        );
        expect(contactRepo.touchInteraction).toHaveBeenCalledWith(SENDER, RECEIVER);
        expect(contactRepo.touchInteraction).toHaveBeenCalledWith(RECEIVER, SENDER);
        expect(realtime.emitToChat).toHaveBeenCalledWith(
            CHAT_ID,
            [SENDER, RECEIVER],
            realtimeEvents.newMessage,
            expect.objectContaining({ chat_id: CHAT_ID }),
        );
        expect(createNotification.execute).toHaveBeenCalledWith(expect.objectContaining({ user_id: RECEIVER }));
    });

    it("404s when the sender is not a chat participant", async () => {
        chatRepo.getChatById.mockResolvedValue(null);
        await expect(useCase.execute(request)).rejects.toThrow(NotFoundError);
    });

    it("refuses to message someone the sender blocked", async () => {
        contactRepo.isBlocked.mockImplementation(async (owner: string) => owner === SENDER);
        await expect(useCase.execute(request)).rejects.toThrow(BadRequestError);
    });

    it("refuses to message someone who blocked the sender", async () => {
        contactRepo.isBlocked.mockImplementation(async (owner: string) => owner === RECEIVER);
        await expect(useCase.execute(request)).rejects.toThrow(ForbiddenError);
    });

    it("validates that a quoted message belongs to the same chat", async () => {
        messageRepo.getMessageById.mockResolvedValue(message({ chat: "9".repeat(24) } as any));

        await expect(useCase.execute({ ...request, reply_to: "d".repeat(24) })).rejects.toThrow(
            "Replied-to message not found",
        );
    });

    it("refuses replies to tombstoned messages", async () => {
        messageRepo.getMessageById.mockResolvedValue(message({ deleted_for_everyone: true } as any));

        await expect(useCase.execute({ ...request, reply_to: "d".repeat(24) })).rejects.toThrow(BadRequestError);
    });

    it("a failed notification does not fail the send", async () => {
        (createNotification.execute as jest.Mock).mockRejectedValue(new Error("push down"));

        await expect(useCase.execute(request)).resolves.toBeInstanceOf(Message);
    });
});
