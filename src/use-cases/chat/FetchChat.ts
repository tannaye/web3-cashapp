import { Logger } from "@domain/types/Common";
import { ChatRepositoryInterface } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { Chat } from "@domain/entities/Chat";
import { toPublicUser } from "@use-cases/user/PublicUser";
import { resolveChatForViewer } from "@use-cases/chat/ChatView";
import NotFoundError from "@domain/errors/NotFoundError";

export interface FetchChatRequest {
    user_id: string;
    chat_id: string;
}

export class FetchChat {
    constructor(
        private readonly logger: Logger,
        private readonly chatRepo: ChatRepositoryInterface,
        private readonly userRepo: UserRepositoryInterface,
    ) {}

    async execute(data: FetchChatRequest): Promise<Chat> {
        this.logger.debug("Fetch Chat Use Case");

        const chat = await this.chatRepo.getChatById(data.chat_id, data.user_id);
        if (!chat) throw new NotFoundError("Chat not found");

        const otherId = chat.participants.find(p => p !== data.user_id);
        const other = otherId ? await this.userRepo.getUserById(otherId) : null;

        return resolveChatForViewer(chat, data.user_id, other ? toPublicUser(other) : undefined);
    }
}
