import { PipelineStage } from "mongoose";
import BaseRepository from "@adapters/repositories/BaseRepo";
import ContactModel, { ContactDocument } from "@infra/mongodb/models/Contact";
import {
    AddContactResult,
    ContactListFilter,
    ContactRepositoryInterface,
} from "@domain/interfaces/repositories/ContactRepositoryInterface";
import { Contact } from "@domain/entities/Contact";
import { Logger, PaginatedResult, RepoOptions } from "@domain/types/Common";
import { lookup, projectQuery, stringToObjectId, unwind } from "@adapters/repositories/Utils";

const CONTACT_USER_FIELDS = [
    "-_id",
    "id",
    "username",
    "display_name",
    "wallet_address",
    "avatar",
    "bio",
    "is_online",
    "last_seen",
];

export class ContactRepo extends BaseRepository<ContactDocument> implements ContactRepositoryInterface {
    constructor(private readonly logger: Logger) {
        super(ContactModel);
    }

    async addContact(ownerId: string, contactUserId: string): Promise<AddContactResult> {
        // Pair lookup must see soft-deleted rows so a re-add restores instead of
        // violating the unique (owner, contact) index — hence the model-level
        // query, with `deleted` explicitly selected (it's select:false).
        const existing = await this.getModel()
            .findOne({
                owner: stringToObjectId(ownerId),
                contact: stringToObjectId(contactUserId),
            })
            .select("+deleted");

        if (existing && !existing.deleted) {
            return { contact: new Contact(existing.toObject({ virtuals: true }) as any), existed: true };
        }

        if (existing) {
            const restored = await this.getModel().findByIdAndUpdate(
                existing._id,
                { $set: { deleted: false, is_favorite: false, is_blocked: false } },
                { new: true },
            );
            return { contact: new Contact(restored!.toObject({ virtuals: true }) as any), existed: false };
        }

        const created = await this.create({
            owner: stringToObjectId(ownerId),
            contact: stringToObjectId(contactUserId),
            is_favorite: false,
            is_blocked: false,
        });
        return { contact: new Contact(created as any), existed: false };
    }

    async getContactById(id: string, ownerId: string, options?: RepoOptions): Promise<Contact | null> {
        const contact = await this.findById(id, { ...options, filter: { owner: stringToObjectId(ownerId) } });
        return contact ? new Contact(contact as any) : null;
    }

    async getContactByUsers(ownerId: string, contactUserId: string, options?: RepoOptions): Promise<Contact | null> {
        const contact = await this.findOne(
            { owner: stringToObjectId(ownerId), contact: stringToObjectId(contactUserId) },
            options,
        );
        return contact ? new Contact(contact as any) : null;
    }

    async editContact(
        id: string,
        ownerId: string,
        data: Partial<Contact>,
        options?: RepoOptions,
    ): Promise<Contact | null> {
        const contact = await this.findOneAndUpdate(
            { id, owner: stringToObjectId(ownerId) },
            data as Record<string, any>,
            options,
        );
        return contact ? new Contact(contact as any) : null;
    }

    async removeContact(id: string, ownerId: string): Promise<Contact | null> {
        const contact = await this.findOneAndDelete({ id, owner: stringToObjectId(ownerId) });
        return contact ? new Contact(contact as any) : null;
    }

    async listContacts(
        ownerId: string,
        filter: ContactListFilter,
        options?: RepoOptions,
    ): Promise<PaginatedResult<Contact>> {
        options = options ?? {};

        const match: Record<string, any> = { deleted: false, owner: stringToObjectId(ownerId) };
        switch (filter) {
            case "favorites":
                match.is_favorite = true;
                match.is_blocked = false;
                break;
            case "recent":
                match.is_blocked = false;
                match.last_interaction_at = { $ne: null };
                break;
            case "blocked":
                match.is_blocked = true;
                break;
            default:
                match.is_blocked = false;
        }

        const prevPipeline: PipelineStage[] = [{ $match: match }];

        options.projection = projectQuery(
            "id",
            "owner",
            "contact",
            "is_favorite",
            "is_blocked",
            "last_interaction_at",
            "created_at",
            "updated_at",
        );
        if (!options.sort) {
            options.sort = filter === "recent" ? { last_interaction_at: -1 } : { created_at: -1 };
        }

        // Join the contact's public profile after pagination (inside the facet).
        const facetPipeline: PipelineStage.FacetPipelineStage[] = [
            lookup({ lk: "contact", fk: "_id", as: "contact_user", coll: "users", projection: CONTACT_USER_FIELDS }),
            unwind("contact_user"),
        ];

        const result = await this.paginate(prevPipeline, facetPipeline, options);
        return { ...result, data: result.data.map(c => new Contact(c as any)) } as unknown as PaginatedResult<Contact>;
    }

    async setBlocked(ownerId: string, targetUserId: string, blocked: boolean): Promise<Contact | null> {
        const owner = stringToObjectId(ownerId);
        const contact = stringToObjectId(targetUserId);

        const existing = await this.getModel().findOne({ owner, contact });

        if (!existing) {
            if (!blocked) return null;
            const created = await this.create({ owner, contact, is_favorite: false, is_blocked: true });
            return new Contact(created as any);
        }

        const updated = await this.getModel().findByIdAndUpdate(
            existing._id,
            { $set: { is_blocked: blocked, deleted: false } },
            { new: true },
        );
        return updated ? new Contact(updated.toObject({ virtuals: true }) as any) : null;
    }

    async isBlocked(ownerId: string, targetUserId: string): Promise<boolean> {
        const count = await this.count({
            owner: stringToObjectId(ownerId),
            contact: stringToObjectId(targetUserId),
            is_blocked: true,
        });
        return count > 0;
    }

    async touchInteraction(ownerId: string, contactUserId: string): Promise<void> {
        await this.getModel().updateOne(
            { owner: stringToObjectId(ownerId), contact: stringToObjectId(contactUserId), deleted: false },
            { $set: { last_interaction_at: new Date() } },
        );
    }
}
