import { Logger, PaginatedResult } from "@domain/types/Common";
import { Chat } from "@domain/entities/Chat";
import { FetchChats } from "@use-cases/chat/FetchChats";
import { FetchChat } from "@use-cases/chat/FetchChat";
import { CreateChat } from "@use-cases/chat/CreateChat";
import { HttpRequest } from "@adapters/controllers/interfaces/HttpRequest";
import { HttpResponse } from "@adapters/controllers/interfaces/HttpResponse";
import { AuthenticateResponse } from "@use-cases/auth/Authenticate";
import { handleError, success, created, badRequest } from "@adapters/controllers/helpers/http";
import { ChatValidator } from "@adapters/validators/ChatValidator";

export class ChatController {
    constructor(
        private readonly logger: Logger,
        private readonly fetchChatsUseCase: FetchChats,
        private readonly fetchChatUseCase: FetchChat,
        private readonly createChatUseCase: CreateChat,
    ) {}

    /**
     * Lists the caller's chats, most recent activity first, with the other
     * participant's profile, last-message preview, and unread count.
     *
     * @param req - Query params: `page` (default 1), `limit` (default 20)
     * @returns 200 with `PaginatedResult<Chat>`
     */
    async fetchChats(
        req: HttpRequest<undefined, undefined, undefined, { page?: string; limit?: string }, AuthenticateResponse>,
    ): Promise<HttpResponse<PaginatedResult<Chat> | Error>> {
        try {
            const error = ChatValidator.validateList(req.query);
            if (error) return badRequest(error);

            const result = await this.fetchChatsUseCase.execute({
                user_id: req.user!.id,
                page: req.query?.page ? Number(req.query.page) : undefined,
                limit: req.query?.limit ? Number(req.query.limit) : undefined,
            });

            return success(result);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Opens (or returns) the one-to-one chat with another user.
     *
     * @param req - Body must contain `user_id`
     * @returns 201 with the new `Chat`, or 200 if the chat already existed
     */
    async createChat(
        req: HttpRequest<{ user_id: string }, undefined, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<Chat | Error>> {
        try {
            const error = ChatValidator.validateCreate(req.body);
            if (error) return badRequest(error);

            const { chat, existed } = await this.createChatUseCase.execute({
                owner_id: req.user!.id,
                user_id: req.body!.user_id,
            });

            return existed ? success(chat) : created(chat);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Returns a single chat the caller participates in.
     *
     * @param req - Route param `id`
     * @returns 200 with the `Chat`, or 404 if missing / not a participant
     */
    async fetchChat(
        req: HttpRequest<undefined, { id: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<Chat | Error>> {
        try {
            const error = ChatValidator.validateChatId(req.params);
            if (error) return badRequest(error);

            const chat = await this.fetchChatUseCase.execute({ user_id: req.user!.id, chat_id: req.params!.id });
            return success(chat);
        } catch (e) {
            return handleError(e);
        }
    }
}
