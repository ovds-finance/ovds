/**
 * @ovds/contracts/interceptors/serialize-response — NestJS response serialization interceptor
 *
 * Automatically transforms outgoing Prisma entities into clean DTO shapes
 * before they hit the wire. Uses @ovds/dto serializer utilities to ensure
 * sensitive fields are stripped, dates are ISO-8601, and decimals are strings.
 *
 * Usage:
 *   import { SerializeResponseInterceptor } from '@ovds/contracts';
 *
 *   @UseInterceptors(SerializeResponseInterceptor)
 *   @Get()
 *   findAll() {
 *     return this.service.findAll(); // Prisma entities → clean JSON
 *   }
 *
 * The interceptor:
 *  1. Detects arrays and applies serializePaginated.
 *  2. Detects single objects and applies serializeEntity.
 *  3. Passes through primitives, null, and already-serialized values unchanged.
 *  4. Uses the standard ApiResponse envelope if wrapInEnvelope is true.
 */ "use strict";
Object.defineProperty(exports, "__esModule", {
    value: true
});
Object.defineProperty(exports, "SerializeResponseInterceptor", {
    enumerable: true,
    get: function() {
        return SerializeResponseInterceptor;
    }
});
const _common = require("@nestjs/common");
const _operators = require("rxjs/operators");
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
class SerializeResponseInterceptor {
    static apply(options) {
        return (0, _common.UseInterceptors)(new SerializeResponseInterceptor(options));
    }
    intercept(context, next) {
        const opts = {
            wrapInEnvelope: this.options.wrapInEnvelope ?? false,
            stripSensitive: this.options.stripSensitive ?? true,
            ...this.options
        };
        return next.handle().pipe((0, _operators.map)(async (raw)=>{
            if (raw === null || raw === undefined) return raw;
            // Already a plain object with envelope shape — pass through
            if (this.isEnvelope(raw)) {
                return raw;
            }
            // Array of entities
            if (Array.isArray(raw)) {
                const serialized = raw.map((item)=>opts.stripSensitive ? (0, _dto.serializeEntity)(item, opts) : item);
                if (opts.wrapInEnvelope) {
                    return serializeApiResponse({
                        success: true,
                        statusCode: 200,
                        data: serialized
                    });
                }
                return serialized;
            }
            // Single entity
            if (typeof raw === 'object' && raw.constructor === Object) {
                const serialized = opts.stripSensitive ? (0, _dto.serializeEntity)(raw, opts) : raw;
                if (opts.wrapInEnvelope) {
                    return serializeApiResponse({
                        success: true,
                        statusCode: 200,
                        data: serialized
                    });
                }
                return serialized;
            }
            return raw;
        }));
    }
    isEnvelope(value) {
        return typeof value === 'object' && value !== null && typeof value.success === 'boolean' && typeof value.statusCode === 'number';
    }
    constructor(options = {}){
        _define_property(this, "options", void 0);
        this.options = options;
    }
}
SerializeResponseInterceptor = _ts_decorate([
    (0, _common.Injectable)(),
    _ts_metadata("design:type", Function),
    _ts_metadata("design:paramtypes", [
        typeof SerializeResponseOptions === "undefined" ? Object : SerializeResponseOptions
    ])
], SerializeResponseInterceptor);
function serializeApiResponse(opts) {
    return {
        success: opts.success,
        statusCode: opts.statusCode,
        timestamp: new Date().toISOString(),
        data: opts.data
    };
}
