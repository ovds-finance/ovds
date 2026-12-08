/**
 * @ovds/contracts/pipes/zod-validation — NestJS validation pipe using Zod schemas
 *
 * Replaces class-validator + class-transformer for endpoints that prefer Zod.
 * Uses the same schemas defined in @ovds/dto and @ovds/contracts/schemas so
 * the frontend and backend enforce identical rules.
 *
 * Usage:
 *   import { ZodValidationPipe, LoginSchema } from '@ovds/contracts';
 *
 *   @Post('login')
 *   login(@Body(new ZodValidationPipe(LoginSchema)) dto: z.infer<typeof LoginSchema>) {
 *     ...
 *   }
 *
 * The pipe:
 *  1. Runs schema.safeParse() on the incoming value.
 *  2. On success, returns the parsed (and possibly coerced) value.
 *  3. On failure, throws BadRequestException with a field-level error map
 *     compatible with the ApiResponse envelope used across the platform.
 */ "use strict";
Object.defineProperty(exports, "__esModule", {
    value: true
});
function _export(target, all) {
    for(var name in all)Object.defineProperty(target, name, {
        enumerable: true,
        get: Object.getOwnPropertyDescriptor(all, name).get
    });
}
_export(exports, {
    get ZodValidationPipe () {
        return ZodValidationPipe;
    },
    get zodErrorsToMap () {
        return _dto.zodErrorsToMap;
    }
});
const _common = require("@nestjs/common");
const _zod = require("zod");
const _dto = require("@ovds/dto");
function _define_property(obj, key, value) {
    if (key in obj) {
        Object.defineProperty(obj, key, {
            value: value,
            enumerable: true,
            configurable: true,
            writable: true
        });
    } else obj[key] = value;
    return obj;
}
function _ts_decorate(decorators, target, key, desc) {
    var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
    if (typeof Reflect === "object" && typeof Reflect.decorate === "function") {
        r = Reflect.decorate(decorators, target, key, desc);
    } else {
        for(var i = decorators.length - 1; i >= 0; i--){
            if (d = decorators[i]) {
                r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
            }
        }
    }
    return c > 3 && r && Object.defineProperty(target, key, r), r;
}
function _ts_metadata(metadataKey, metadataValue) {
    if (typeof Reflect === "object" && typeof Reflect.metadata === "function") {
        return Reflect.metadata(metadataKey, metadataValue);
    }
}
class ZodValidationPipe {
    static create(schema, options) {
        return new ZodValidationPipe(schema, options?.applyTransforms ?? true, options?.errorPrefix ?? 'Validation failed');
    }
    transform(value) {
        try {
            if (this.applyTransforms) {
                return this.schema.parse(value);
            }
            const result = this.schema.safeParse(value);
            if (!result.success) {
                throw new _zod.ZodError(result.error.issues);
            }
            return result.data;
        } catch (error) {
            if (error instanceof _zod.ZodError) {
                const fields = {};
                for (const issue of error.issues){
                    const key = issue.path.join('.') || '_root';
                    fields[key] = issue.message;
                }
                throw new _common.BadRequestException({
                    success: false,
                    statusCode: 400,
                    message: `${this.errorPrefix}: ${error.issues.length} error(s)`,
                    fields
                });
            }
            throw error;
        }
    }
    constructor(schema, applyTransforms = true, errorPrefix = 'Validation failed'){
        _define_property(this, "schema", void 0);
        _define_property(this, "applyTransforms", void 0);
        _define_property(this, "errorPrefix", void 0);
        this.schema = schema;
        this.applyTransforms = applyTransforms;
        this.errorPrefix = errorPrefix;
    }
}
ZodValidationPipe = _ts_decorate([
    (0, _common.Injectable)(),
    _ts_metadata("design:type", Function),
    _ts_metadata("design:paramtypes", [
        typeof T === "undefined" ? Object : T,
        void 0,
        void 0
    ])
], ZodValidationPipe);
