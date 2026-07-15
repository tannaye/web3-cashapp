import { User, UserProps } from "@domain/entities/User";
import { PaginatedResult, RepoOptions } from "@domain/types/Common";

export interface UserRepositoryInterface {
    createUser(user: Omit<UserProps, "id" | "created_at" | "updated_at">): Promise<User>;
    getUserById(id: string, options?: RepoOptions): Promise<User | null>;
    getUserByWalletAddress(walletAddress: string, options?: RepoOptions): Promise<User | null>;
    getUserByUsername(username: string, options?: RepoOptions): Promise<User | null>;
    editUser(id: string, user: Partial<UserProps>, options?: RepoOptions): Promise<User | null>;
    searchUsers(search: string, excludeId?: string, options?: RepoOptions): Promise<PaginatedResult<User>>;
    /** Adds a push token to the user's devices (idempotent). */
    addDeviceToken(id: string, token: string): Promise<void>;
    removeDeviceToken(id: string, token: string): Promise<void>;
}
