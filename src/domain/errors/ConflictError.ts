export default class ConflictError extends Error {
    constructor(msg?: string) {
        super(msg || "Conflict");
        this.name = "ConflictError";
        this.message = <string>msg;
    }
}
