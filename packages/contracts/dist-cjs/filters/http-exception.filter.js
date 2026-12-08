/**
 * @ovds/contracts/filters/http-exception — global NestJS exception filter
 *
 * Formats all HTTP exceptions into the standard ApiResponse envelope defined
 * in @ovds/dto and used across the platform. This guarantees that error
 * responses are predictable for the frontend regardless of where they originate.
 *
 * Envelope shape:
 *   {
 *     success: false,
 *     statusCode: 400|404|500...,
 *     message: "Validation failed: 2 error(s)",
 *     fields: { "email": "Invalid email", "password": "Too short" },
 *     error: "Bad Request",
 *     requestId: "abc-123",
 *     timestamp: "2026-09-06T04:00:00.000Z",
 *     ms: "12"
 *   }
 *
 * Usage (in main.ts):
 *   import { HttpExceptionFilter } from '@ovds/contracts';
 *   app.useGlobalFilters(new HttpExceptionFilter());
 */ "use strict";
Object.defineProperty(exports, "__esModule", {
    value: true
});
Object.defineProperty(exports, "HttpExceptionFilter", {
    enumerable: true,
    get: function() {
        return HttpExceptionFilter;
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
class HttpExceptionFilter {
    catch(exception, host) {
        const ctx = host.switchToHttp();
        const response = ctx.getResponse();
        const request = ctx.getRequest();
        const requestId = this.options.requestIdExtractor?.(host) ?? request.headers['x-request-id'] ?? request.id ?? crypto.randomUUID();
        let statusCode = _common.HttpStatus.INTERNAL_SERVER_ERROR;
        let message = 'Internal server error';
        let fields;
        let error;
        if (exception instanceof _common.HttpException) {
            statusCode = exception.getStatus();
            const exMessage = exception.getResponse();
            if (typeof exMessage === 'string') {
                message = exMessage;
            } else if (typeof exMessage === 'object' && exMessage !== null) {
                const obj = exMessage;
                message = obj.message ?? exception.message;
                fields = obj.fields;
                error = obj.error;
            } else {
                message = exception.message;
            }
            error = error ?? exception.name;
        } else if (exception instanceof _zod.ZodError) {
            statusCode = _common.HttpStatus.BAD_REQUEST;
            message = `Validation failed: ${exception.issues.length} error(s)`;
            fields = this.options.normalizeZodErrors !== false ? (0, _dto.zodErrorsToMap)(exception) : undefined;
            error = 'ZodValidationError';
        } else if (exception instanceof Error) {
            message = exception.message;
            error = exception.name;
        }
        const start = request['startTime'];
        const ms = start ? `${Date.now() - start}ms` : undefined;
        const envelope = (0, _dto.serializeApiResponse)({
            success: false,
            statusCode,
            message,
            data: undefined,
            error,
            fields,
            requestId,
            ms
        });
        response.status(statusCode).json(envelope);
    }
    constructor(options = {}){
        _define_property(this, "options", void 0);
        this.options = options;
    }
}
HttpExceptionFilter = _ts_decorate([
    (0, _common.Catch)(),
    _ts_metadata("design:type", Function),
    _ts_metadata("design:paramtypes", [
        typeof HttpExceptionFilterOptions === "undefined" ? Object : HttpExceptionFilterOptions
    ])
], HttpExceptionFilter);
