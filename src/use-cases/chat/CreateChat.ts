import { Logger } from "@domain/types/Common";
import { ChatRepositoryInterface, CreateChatResult } from "@domain/interfaces/repositories/ChatRepositoryInterface";
import { ContactRepositoryInterface } from "@domain/interfaces/repositories/ContactRepositoryInterface";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { toPublicUser } from "@use-cases/user/PublicUser";
import { resolveChatForViewer } from "@use-cases/chat/ChatView";
import BadRequestError from "@domain/errors/BadRequestError";
import NotFoundError from "@domain/errors/NotFoundError";
import ForbiddenError from "@domain/errors/ForbiddenError";

export interface CreateChatRequest {
    owner_id: string;
    user_id: string;
}

export class CreateChat {
    constructor(
        private readonly logger: Logger,
        private readonly chatRepo: ChatRepositoryInterface,
        private readonly contactRepo: ContactRepositoryInterface,
        private readonly userRepo: UserRepositoryInterface,
    ) {}

    async execute(data: CreateChatRequest): Promise<CreateChatResult> {
        this.logger.debug("Create Chat Use Case");

        if (data.owner_id === data.user_id) throw new BadRequestError("You cannot start a chat with yourself");

        const target = await this.userRepo.getUserById(data.user_id);
        if (!target) throw new NotFoundError("User not found");

        const [blockedByMe, blockedByThem] = await Promise.all([
            this.contactRepo.isBlocked(data.owner_id, data.user_id),
            this.contactRepo.isBlocked(data.user_id, data.owner_id),
        ]);
        if (blockedByMe) throw new BadRequestError("Unblock this user first");
        if (blockedByThem) throw new ForbiddenError("You cannot start a chat with this user");

        const { chat, existed } = await this.chatRepo.createChat(data.owner_id, data.user_id);

        return { chat: resolveChatForViewer(chat, data.owner_id, toPublicUser(target)), existed };
    }
}
