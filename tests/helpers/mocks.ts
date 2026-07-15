import { Logger } from "@domain/types/Common";
import { RealtimeServiceInterface } from "@domain/interfaces/services/RealtimeServiceInterface";
import { CreateNotification } from "@use-cases/notification/CreateNotification";

export const mockLogger = (): Logger => ({
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
    debug: jest.fn(),
    log: jest.fn(),
});

export const mockRealtime = (): jest.Mocked<RealtimeServiceInterface> => ({
    emitToUser: jest.fn(),
    emitToUsers: jest.fn(),
    emitToChat: jest.fn(),
    broadcast: jest.fn(),
});

export const mockCreateNotification = (): jest.Mocked<Pick<CreateNotification, "execute">> =>
    ({ execute: jest.fn().mockResolvedValue({}) }) as any;
