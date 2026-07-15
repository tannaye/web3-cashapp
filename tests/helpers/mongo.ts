import { MongoMemoryServer } from "mongodb-memory-server";
import mongoose from "mongoose";

let mongod: MongoMemoryServer;

export const connectTestMongo = async (): Promise<void> => {
    mongod = await MongoMemoryServer.create();
    await mongoose.connect(mongod.getUri("repo-test"));
};

export const disconnectTestMongo = async (): Promise<void> => {
    await mongoose.disconnect();
    await mongod.stop();
};

export const clearCollections = async (): Promise<void> => {
    const collections = mongoose.connection.collections;
    for (const name of Object.keys(collections)) {
        await collections[name].deleteMany({});
    }
};

export const newId = (): string => new mongoose.Types.ObjectId().toHexString();
