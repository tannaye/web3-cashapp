import { ObjectId } from "mongodb";
import { PipelineStage, Schema } from "mongoose";
import moment from "moment";

export const isValidObjectId = (id: string): boolean => ObjectId.isValid(id);

export const objectIdToString = (objectId: ObjectId): string => objectId.toHexString();

export const stringToObjectId = (string: string): ObjectId => new ObjectId(string);

export const stringToObjectIds = (strings: string[]): ObjectId[] => strings.map(s => stringToObjectId(s));

export const mapDocument = (document: any): any => {
    const { _id: objectId, ...rest } = document;
    return { ...rest, id: objectIdToString(objectId) };
};

export const mapCollection = (collection: any[]): any[] => collection.map(mapDocument);

export interface ILookup {
    lk: string;
    fk: string;
    as: string;
    coll: string;
    query?: Record<string, any>;
    projection?: string[];
}

export const lookup = (
    { lk, fk, as, coll, query, projection }: ILookup,
    ...pipeline: Exclude<PipelineStage, PipelineStage.Merge | PipelineStage.Out>[]
): PipelineStage.Lookup => {
    if (!pipeline) pipeline = [];
    if (projection && projection.length > 0) pipeline.push(project(...projection));

    const innerPipeline: Exclude<PipelineStage, PipelineStage.Merge | PipelineStage.Out>[] = [
        { $match: { deleted: false, ...query, $expr: { $eq: ["$" + fk, "$$id"] } } },
        ...pipeline,
    ];

    return { $lookup: { from: coll, let: { id: "$" + lk }, as, pipeline: innerPipeline } };
};

export const project = (...fields: string[]): PipelineStage.Project => ({ $project: projectQuery(...fields) });

export const projectQuery = (...fields: string[]): Record<string, any> => {
    const result: Record<string, any> = {};
    for (const field of fields) {
        if (field === "id") result["id"] = { $toString: "$_id" };
        else if (field[0] === "-") result[field.substring(1)] = 0;
        else result[field] = 1;
    }
    return result;
};

export const unwind = (path: string, preserveNullAndEmptyArrays = true): PipelineStage.Unwind => ({
    $unwind: { path: `$${path}`, preserveNullAndEmptyArrays },
});

export const searchPipeline = (search: string, ...fields: string[]): PipelineStage[] => {
    const pipeline: PipelineStage[] = [];
    if (!search) return pipeline;

    const searchList = search.split(" ").filter(s => s !== "");

    for (const term of searchList) {
        const innerSearchQueries = fields.map(field => ({
            [field]: new RegExp(term.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"),
        }));
        if (innerSearchQueries.length > 0) {
            pipeline.push({ $match: { $or: innerSearchQueries } });
        }
    }

    return pipeline;
};

export const parseQuery = (query: Record<string, any>, ...rules: string[]): Record<string, any> => {
    if (query.id !== undefined) {
        query["_id"] = isValidObjectId(query.id) ? stringToObjectId(query.id) : query.id;
        delete query.id;
    }

    const result: Record<string, any> = { deleted: false, ...query };

    if (!rules) return result;

    for (const rule of rules) {
        const split = rule.split("-");
        if (split.length < 2) continue;

        const [r, field] = split;
        if (result[field] === undefined) continue;

        switch (r) {
            case "id":
                if (isValidObjectId(result[field])) result[field] = stringToObjectId(result[field]);
                break;
            case "ids":
                if (Array.isArray(result[field])) {
                    result[field] = { $in: result[field].filter(isValidObjectId).map(stringToObjectId) };
                }
                break;
            case "r":
                if (typeof result[field] === "object") {
                    const obj: Record<string, any> = {};
                    if (result[field].start !== undefined) obj.$gte = result[field].start;
                    if (result[field].end !== undefined) obj.$lte = result[field].end;
                    result[field] = obj;
                }
                break;
        }
    }

    return result;
};

export const searchIndexPipeline = (
    search: string,
    query: Record<string, any>,
    schema?: Schema<any>,
): PipelineStage[] => {
    const pipeline: PipelineStage[] = [];

    if (!search) {
        pipeline.push({ $match: query });
        if (schema) {
            const fields: string[] = [];
            schema.eachPath((path, type) => {
                if (type.options.select !== false && !["__v"].includes(path)) fields.push(path);
            });
            pipeline.push(project(...fields, "id", "created_at", "updated_at"));
        }
        return pipeline;
    }

    query["$text"] = { $search: search, $caseSensitive: false, $diacriticSensitive: false };
    pipeline.push({ $match: query });

    if (!schema) return pipeline;

    const fields: string[] = [];
    schema.eachPath((path, type) => {
        if (type.options.select !== false && !["__v"].includes(path)) fields.push(path);
    });
    const projectMap = projectQuery(...fields, "id", "created_at", "updated_at");
    projectMap["search_score"] = { $meta: "textScore" };
    pipeline.push({ $project: projectMap }, { $sort: { search_score: { $meta: "textScore" } } });

    return pipeline;
};

export const getPreviousDates = ({ start, end }: { start: Date; end: Date }): { start: Date; end: Date } => {
    const mStart = moment(start);
    const mEnd = moment(end);
    if (mStart.isAfter(mEnd)) throw new Error("Start date cannot be after end date");
    const duration = moment.duration(mEnd.diff(mStart));
    const previousEnd = moment(mStart).subtract(1, "millisecond");
    const previousStart = moment(previousEnd).subtract(duration);
    return { start: previousStart.toDate(), end: previousEnd.toDate() };
};

export const renameObjectField = <T extends object, K extends keyof T>(
    obj: T,
    oldKey: K,
    newKey: string,
): Omit<T, K> & Record<string, any> => {
    const result = { ...obj };
    if (oldKey in result) {
        result[newKey as keyof typeof result] = result[oldKey];
        delete result[oldKey];
    }
    return result;
};

export const removeField = <T extends object, K extends keyof T>(obj: T, fieldToRemove: K): Omit<T, K> => {
    const { [fieldToRemove]: _removed, ...restObj } = obj;
    return restObj as Omit<T, K>;
};
