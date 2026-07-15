import { PipelineStage } from "mongoose";
import BaseRepository from "@adapters/repositories/BaseRepo";
import UserModel, { UserDocument } from "@infra/mongodb/models/User";
import { UserRepositoryInterface } from "@domain/interfaces/repositories/UserRepositoryInterface";
import { User, UserProps, userStatus } from "@domain/entities/User";
import { Logger, PaginatedResult, RepoOptions } from "@domain/types/Common";
import { projectQuery, searchPipeline, stringToObjectId } from "@adapters/repositories/Utils";

export class UserRepo extends BaseRepository<UserDocument> implements UserRepositoryInterface {
    constructor(private readonly logger: Logger) {
        super(UserModel);
    }

    async createUser(user: Omit<UserProps, "id" | "created_at" | "updated_at">): Promise<User> {
        return new User(await this.create(user));
    }

    async getUserById(id: string, options?: RepoOptions): Promise<User | null> {
        const user = await this.findById(id, options);
        return user ? new User(user) : null;
    }

    async getUserByWalletAddress(walletAddress: string, options?: RepoOptions): Promise<User | null> {
        const user = await this.findOne({ wallet_address: walletAddress }, options);
        return user ? new User(user) : null;
    }

    async getUserByUsername(username: string, options?: RepoOptions): Promise<User | null> {
        const user = await this.findOne({ username }, options);
        return user ? new User(user) : null;
    }

    async editUser(id: string, data: Partial<UserProps>, options?: RepoOptions): Promise<User | null> {
        const user = await this.findOneAndUpdate({ id }, data, options);
        return user ? new User(user) : null;
    }

    async searchUsers(search: string, excludeId?: string, options?: RepoOptions): Promise<PaginatedResult<User>> {
        options = options ?? {};

        const match: Record<string, any> = { deleted: false, status: userStatus.active };
        if (excludeId) match._id = { $ne: stringToObjectId(excludeId) };

        const prevPipeline: PipelineStage[] = [
            { $match: match },
            ...searchPipeline(search, "username", "display_name"),
        ];

        options.projection = projectQuery(
            "id",
            "username",
            "display_name",
            "wallet_address",
            "avatar",
            "bio",
            "is_online",
            "last_seen",
            "created_at",
        );
        if (!options.sort) options.sort = { created_at: -1 };

        const result = await this.paginate(prevPipeline, [], options);
        return { ...result, data: result.data.map(u => new User(u)) } as unknown as PaginatedResult<User>;
    }

    async addDeviceToken(id: string, token: string): Promise<void> {
        await this.getModel().updateOne(
            { _id: stringToObjectId(id), deleted: false },
            { $addToSet: { device_tokens: token } },
        );
    }

    async removeDeviceToken(id: string, token: string): Promise<void> {
        await this.getModel().updateOne(
            { _id: stringToObjectId(id), deleted: false },
            { $pull: { device_tokens: token } },
        );
    }
}
