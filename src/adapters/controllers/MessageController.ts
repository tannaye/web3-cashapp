import { Logger, PaginatedResult } from "@domain/types/Common";
import { Message } from "@domain/entities/Message";
import { SendMessage } from "@use-cases/message/SendMessage";
import { FetchMessages } from "@use-cases/message/FetchMessages";
import { EditMessage } from "@use-cases/message/EditMessage";
import { DeleteMessage } from "@use-cases/message/DeleteMessage";
import { ReactToMessage } from "@use-cases/message/ReactToMessage";
import { RemoveReaction } from "@use-cases/message/RemoveReaction";
import { PinMessage } from "@use-cases/message/PinMessage";
import { MarkMessagesRead, MarkMessagesReadResponse } from "@use-cases/message/MarkMessagesRead";
import { HttpRequest } from "@adapters/controllers/interfaces/HttpRequest";
import { HttpResponse } from "@adapters/controllers/interfaces/HttpResponse";
import { AuthenticateResponse } from "@use-cases/auth/Authenticate";
import { handleError, success, created, noContent, badRequest } from "@adapters/controllers/helpers/http";
import { MessageValidator } from "@adapters/validators/MessageValidator";

export class MessageController {
    constructor(
        private readonly logger: Logger,
        private readonly sendMessageUseCase: SendMessage,
        private readonly fetchMessagesUseCase: FetchMessages,
        private readonly editMessageUseCase: EditMessage,
        private readonly deleteMessageUseCase: DeleteMessage,
        private readonly reactToMessageUseCase: ReactToMessage,
        private readonly removeReactionUseCase: RemoveReaction,
        private readonly pinMessageUseCase: PinMessage,
        private readonly markMessagesReadUseCase: MarkMessagesRead,
    ) {}

    /**
     * Lists a chat's messages, newest first, with quoted replies joined in.
     *
     * @param req - Route param `chatId`; query: `search`, `pinned` (true|false), `page`, `limit`
     * @returns 200 with `PaginatedResult<Message>`
     */
    async fetchMessages(
        req: HttpRequest<
            undefined,
            { chatId: string },
            undefined,
            { search?: string; pinned?: string; page?: string; limit?: string },
            AuthenticateResponse
        >,
    ): Promise<HttpResponse<PaginatedResult<Message> | Error>> {
        try {
            const error = MessageValidator.validateList({ ...req.params, ...req.query });
            if (error) return badRequest(error);

            const result = await this.fetchMessagesUseCase.execute({
                user_id: req.user!.id,
                chat_id: req.params!.chatId,
                search: req.query?.search,
                pinned: req.query?.pinned === "true" ? true : undefined,
                page: req.query?.page ? Number(req.query.page) : undefined,
                limit: req.query?.limit ? Number(req.query.limit) : undefined,
            });

            return success(result);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Sends a text message into a chat, optionally quoting another message.
     *
     * @param req - Body must contain `chat_id` and `text`; `reply_to` is optional
     * @returns 201 with the new `Message`
     */
    async sendMessage(
        req: HttpRequest<
            { chat_id: string; text: string; reply_to?: string },
            undefined,
            undefined,
            undefined,
            AuthenticateResponse
        >,
    ): Promise<HttpResponse<Message | Error>> {
        try {
            const error = MessageValidator.validateSend(req.body);
            if (error) return badRequest(error);

            const message = await this.sendMessageUseCase.execute({
                sender_id: req.user!.id,
                chat_id: req.body!.chat_id,
                text: req.body!.text,
                reply_to: req.body!.reply_to,
            });

            return created(message);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Edits a message's text (sender only).
     *
     * @param req - Route param `id`; body must contain `text`
     * @returns 200 with the updated `Message`
     */
    async editMessage(
        req: HttpRequest<{ text: string }, { id: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<Message | Error>> {
        try {
            const error = MessageValidator.validateMessageId(req.params) || MessageValidator.validateEdit(req.body);
            if (error) return badRequest(error);

            const message = await this.editMessageUseCase.execute({
                user_id: req.user!.id,
                message_id: req.params!.id,
                text: req.body!.text,
            });

            return success(message);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Deletes a message — for the caller only, or for everyone (sender only).
     *
     * @param req - Route param `id`; optional body `{ for_everyone: boolean }`
     * @returns 204 No Content
     */
    async deleteMessage(
        req: HttpRequest<{ for_everyone?: boolean }, { id: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<undefined | Error>> {
        try {
            const error = MessageValidator.validateMessageId(req.params) || MessageValidator.validateDelete(req.body);
            if (error) return badRequest(error);

            await this.deleteMessageUseCase.execute({
                user_id: req.user!.id,
                message_id: req.params!.id,
                for_everyone: req.body?.for_everyone,
            });

            return noContent();
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Adds (or replaces) the caller's emoji reaction on a message.
     *
     * @param req - Route param `id`; body must contain `emoji`
     * @returns 200 with the updated `Message`
     */
    async reactToMessage(
        req: HttpRequest<{ emoji: string }, { id: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<Message | Error>> {
        try {
            const error = MessageValidator.validateMessageId(req.params) || MessageValidator.validateReaction(req.body);
            if (error) return badRequest(error);

            const message = await this.reactToMessageUseCase.execute({
                user_id: req.user!.id,
                message_id: req.params!.id,
                emoji: req.body!.emoji,
            });

            return success(message);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Removes the caller's reaction from a message.
     *
     * @param req - Route param `id`
     * @returns 200 with the updated `Message`
     */
    async removeReaction(
        req: HttpRequest<undefined, { id: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<Message | Error>> {
        try {
            const error = MessageValidator.validateMessageId(req.params);
            if (error) return badRequest(error);

            const message = await this.removeReactionUseCase.execute({
                user_id: req.user!.id,
                message_id: req.params!.id,
            });

            return success(message);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Pins or unpins a message (toggle when body omitted).
     *
     * @param req - Route param `id`; optional body `{ pinned: boolean }`
     * @returns 200 with the updated `Message`
     */
    async pinMessage(
        req: HttpRequest<{ pinned?: boolean }, { id: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<Message | Error>> {
        try {
            const error = MessageValidator.validateMessageId(req.params) || MessageValidator.validatePin(req.body);
            if (error) return badRequest(error);

            const message = await this.pinMessageUseCase.execute({
                user_id: req.user!.id,
                message_id: req.params!.id,
                pinned: req.body?.pinned,
            });

            return success(message);
        } catch (e) {
            return handleError(e);
        }
    }

    /**
     * Marks all of the other participant's messages in a chat as read and
     * resets the caller's unread counter.
     *
     * @param req - Route param `chatId`
     * @returns 200 with `{ read: number }`
     */
    async markMessagesRead(
        req: HttpRequest<undefined, { chatId: string }, undefined, undefined, AuthenticateResponse>,
    ): Promise<HttpResponse<MarkMessagesReadResponse | Error>> {
        try {
            const error = MessageValidator.validateChatId(req.params);
            if (error) return badRequest(error);

            const result = await this.markMessagesReadUseCase.execute({
                user_id: req.user!.id,
                chat_id: req.params!.chatId,
            });

            return success(result);
        } catch (e) {
            return handleError(e);
        }
    }
}
