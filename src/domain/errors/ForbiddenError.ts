export default class ForbiddenError extends Error {
    constructor(msg?: string) {
        super(msg || "Forbidden");
        this.name = "ForbiddenError";
        this.message = <string>msg;
    }
}
