import Validator from "validatorjs";

const validate = (data: any, rules: Record<string, string>): void => {
    const validation = new Validator(data, rules);

    if (validation.fails()) {
        const errors = validation.errors.all();
        const firstKey = Object.keys(errors)[0];
        const firstMessage = errors[firstKey][0];
        throw new Error(firstMessage);
    }
};

export default { validate };
