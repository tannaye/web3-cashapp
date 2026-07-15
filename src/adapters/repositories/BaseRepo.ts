import { Model, PipelineStage, Document } from "mongoose";
import { RepoOptions, PaginatedResult } from "@domain/types/Common";
import { parseQuery, stringToObjectId } from "@adapters/repositories/Utils";

const getSkip = (page: number, limit: number): number => {
    page--;
    let skip = page * limit;
    if (skip <= 0) skip = 0;
    return skip;
};

const paging = <T>(page: number, limit: number, count: number): PaginatedResult<T> => {
    let offset: number = 0;
    if (page > 0) offset = (page - 1) * limit;

    const res: PaginatedResult<T> = {
        total: count,
        page,
        paging_counter: offset,
        limit,
        total_pages: Math.ceil(count / limit),
        data: [],
        has_prev_page: false,
        has_next_page: false,
        prev_page: 0,
        next_page: 0,
    };

    if (page > 1) {
        res.prev_page = page - 1;
        res.has_prev_page = true;
    } else {
        res.prev_page = page;
        res.has_prev_page = false;
    }

    if (page == res.total_pages) {
        res.next_page = page;
        res.has_next_page = false;
    } else {
        res.next_page = page + 1;
        res.has_next_page = true;
    }

    if (res.page != res.prev_page && res.total > 0) {
        res.has_prev_page = true;
    } else {
        res.has_prev_page = false;
        res.prev_page = 0;
    }

    if (res.page != res.next_page && res.total > 0 && res.page <= res.total_pages) {
        res.has_next_page = true;
    } else {
        res.has_next_page = false;
        res.next_page = 0;
    }

    return res;
};

/**
 * Generic base repository providing standard CRUD and pagination operations
 * for any Mongoose model. Extend this class and pass your model to the super
 * constructor — you get all methods for free.
 *
 * All read methods run `parseQuery` automatically, which:
 * - Appends `deleted: false` to every query (soft-delete filter)
 * - Converts `"id-<field>"` rule strings to `ObjectId`
 * - Converts `"r-<field>"` rule strings to `{ $gte, $lte }` date ranges
 *
 * @template T - Mongoose Document type for the underlying model
 */
export default class BaseRepository<T extends Document> {
    constructor(private readonly model: Model<T>) {}

    /**
     * Returns all documents matching `query`, sorted by `created_at` descending by default.
     *
     * @param query - Raw filter object; `parseQuery` is applied before execution
     * @param option - Optional projection, sort, limit, and extra filter rules
     */
    async find(query: Record<string, any>, option?: RepoOptions): Promise<T[]> {
        option = option ?? {};
        option.filter = option.filter ?? {};
        query = parseQuery({ ...query, ...option.filter }, ...(option?.rules || []), "r-created_at", "r-updated_at");

        const q = this.model.find(query);
        if (option?.projection) q.select(option.projection);
        if (option?.sort) q.sort(option.sort);
        else q.sort({ created_at: -1 });
        if (option?.limit) q.limit(option.limit);

        const res = await q.exec();
        return res.map(r => r.toObject({ virtuals: true }) as T);
    }

    /**
     * Returns the first document matching `query`.
     *
     * @param query - Raw filter object
     * @param option - Optional projection, sort, limit, and extra filter rules
     * @returns The matching document or `null`
     */
    async findOne(query: Record<string, any>, option?: RepoOptions): Promise<T | null> {
        option = option ?? {};
        option.filter = option.filter ?? {};
        query = parseQuery({ ...query, ...option.filter }, ...(option?.rules || []), "r-created_at", "r-updated_at");

        const q = this.model.findOne(query);
        if (option?.projection) q.select(option.projection);
        if (option?.sort) q.sort(option.sort);
        else q.sort({ created_at: -1 });
        if (option?.limit) q.limit(option.limit);

        const res = await q.exec();
        return res ? (res.toObject({ virtuals: true }) as T) : null;
    }

    /**
     * Looks up a document by its MongoDB `_id`.
     *
     * @param id - Hex string ObjectId
     * @param option - Optional projection and extra filters applied on top of the `_id` match
     * @returns The document or `null`
     */
    async findById(id: string, option?: RepoOptions): Promise<T | null> {
        option = option ?? {};
        option.filter = option.filter ?? {};
        const query = { ...option.filter, _id: stringToObjectId(id) };
        return this.findOne(query, option);
    }

    /**
     * Runs an aggregation pipeline through `$facet` to return a paginated result set.
     *
     * The caller provides:
     * - `prevPipeline` — stages that run before paging (match, lookup, addFields, etc.)
     * - `pipeline` — stages that run inside the data facet after skip/limit (e.g. `$lookup` for related docs)
     *
     * @param prevPipeline - Stages executed before the `$facet` (filtering, joins, etc.)
     * @param pipeline - Stages inside the data bucket of the `$facet` (post-pagination lookups)
     * @param option - Pagination settings (`page`, `limit`), projection, and sort
     * @returns `PaginatedResult<T>` with metadata and the current page's data
     */
    async paginate(
        prevPipeline: PipelineStage[],
        pipeline: PipelineStage.FacetPipelineStage[],
        option?: RepoOptions,
    ): Promise<PaginatedResult<T>> {
        option = option ?? {};
        if (!prevPipeline) prevPipeline = [];

        if (option?.projection) prevPipeline.push({ $project: option.projection });

        const skip = getSkip(option?.pagination?.page || 1, option?.pagination?.limit || 10);
        const facetData: PipelineStage.FacetPipelineStage[] = [];

        if (option?.sort) facetData.push({ $sort: option.sort });
        facetData.push({ $skip: skip }, { $limit: option?.pagination?.limit || 10 });
        facetData.push(...pipeline);

        const facet: PipelineStage.Facet = {
            $facet: {
                data: facetData,
                total: [{ $count: "count" }],
            },
        };

        prevPipeline.push(facet);

        const docs: { total: { count: number }[]; data: any[] }[] = await this.model.aggregate(prevPipeline);

        let data: T[] = [];
        let count: number = 0;

        if (docs.length > 0 && docs[0].data.length > 0) {
            count = docs[0].total[0].count;
            data = docs[0].data;
        }

        const paginationData = paging<T>(option?.pagination?.page || 1, option?.pagination?.limit || 10, count);
        paginationData.data = data;
        return paginationData;
    }

    /**
     * Runs a raw aggregation pipeline and returns the resulting documents.
     *
     * @param pipeline - Mongoose aggregation stages
     * @param option - Optional sort, limit, and projection appended to the pipeline
     */
    async aggregate(pipeline: PipelineStage[], option?: RepoOptions): Promise<any[]> {
        option = option ?? {};
        if (option?.sort) pipeline.push({ $sort: option.sort });
        if (option?.limit) pipeline.push({ $limit: option.limit });
        if (option?.projection) pipeline.push({ $project: option.projection });
        return this.model.aggregate(pipeline);
    }

    /**
     * Inserts a new document, always setting `deleted: false`.
     *
     * @param data - Fields for the new document
     * @returns The created document with virtuals applied
     */
    async create(data: Record<string, any>): Promise<T> {
        const res = await this.model.create({ ...data, deleted: false });
        return res.toObject({ virtuals: true }) as T;
    }

    /**
     * Returns the number of documents matching `query`.
     *
     * @param query - Filter object; `parseQuery` is applied
     * @param option - Optional extra rules (ObjectId conversion, date ranges)
     */
    async count(query: Record<string, any>, option?: RepoOptions): Promise<number> {
        query = parseQuery(query, ...(option?.rules || []), "r-created_at", "r-updated_at");
        return this.model.countDocuments(query);
    }

    /**
     * Finds the first document matching `query` and applies a `$set` update.
     *
     * @param query - Filter to locate the document
     * @param data - Fields to update via `$set`
     * @param option - `old_data: true` returns the document before the update; default returns the updated version
     * @returns The updated (or original) document, or `null` if no match
     */
    async findOneAndUpdate(
        query: Record<string, any>,
        data: Record<string, any>,
        option?: RepoOptions,
    ): Promise<T | null> {
        option = option ?? {};
        option.filter = option.filter ?? {};
        query = parseQuery({ ...query, ...option.filter }, ...(option?.rules || []), "r-created_at", "r-updated_at");

        const opt: Record<string, any> = { new: true };
        if (option?.old_data) opt.new = false;
        if (option?.projection) opt.select = option.projection;
        if (option?.sort) opt.sort = option.sort;
        else opt.sort = { created_at: -1 };
        if (option?.limit) opt.limit = option.limit;

        const res = await this.model.findOneAndUpdate(query, { $set: data }, opt);
        return res ? (res.toObject({ virtuals: true }) as T) : null;
    }

    /**
     * Soft-deletes the first document matching `query` by setting `deleted: true`.
     *
     * @param query - Filter to locate the document
     * @param option - Extra filter rules applied on top of the query
     * @returns The document before soft-deletion, or `null` if not found
     */
    async findOneAndDelete(query: Record<string, any>, option?: RepoOptions): Promise<T | null> {
        option = option ?? {};
        option.filter = option.filter ?? {};
        return await this.findOneAndUpdate({ ...query, ...option.filter }, { deleted: true }, option);
    }

    /**
     * Soft-deletes all documents matching `query`.
     *
     * @param query - Filter; `parseQuery` is applied
     * @param option - Extra filter rules
     */
    async deleteMany(query: Record<string, any>, option?: RepoOptions): Promise<void> {
        option = option ?? {};
        option.filter = option.filter ?? {};
        query = parseQuery({ ...query, ...option.filter }, ...(option?.rules || []), "r-created_at", "r-updated_at");
        await this.model.updateMany(query, { $set: { deleted: true } });
    }

    /**
     * Applies a `$set` update to all documents matching `query` and stamps `updated_at`.
     *
     * @param query - Filter; `parseQuery` is applied
     * @param data - Fields to update via `$set`
     * @param option - Extra filter rules
     */
    async updateMany(query: Record<string, any>, data: Record<string, any>, option?: RepoOptions): Promise<void> {
        option = option ?? {};
        option.filter = option.filter ?? {};
        query = parseQuery({ ...query, ...option.filter }, ...(option?.rules || []), "r-created_at", "r-updated_at");
        await this.model.updateMany(query, { $set: { ...data, updated_at: new Date() } });
    }

    /**
     * Inserts multiple documents in a single operation, always setting `deleted: false`.
     *
     * @param data - Array of field objects for the new documents
     * @returns The created documents with virtuals applied
     */
    async insertMany(data: Array<Record<string, any>>): Promise<T[]> {
        const res = await this.model.insertMany(data.map(d => ({ ...d, deleted: false })));
        return res.map(r => r.toObject({ virtuals: true }) as T);
    }

    /** Returns the underlying Mongoose model (use for complex queries not covered by BaseRepo). */
    getModel(): Model<T> {
        return this.model;
    }

    /** Returns the MongoDB collection name for this model. */
    getCollectionName(): string {
        return this.model.collection.name;
    }
}
