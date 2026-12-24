/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022-2025 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { ArrProto, FUNCTION, LENGTH, OBJECT, ObjClass, ObjProto } from "../internal/constants";
import { isFunction, isStrictUndefined } from "../helpers/base";
import { objHasOwn } from "./has_own";
import { _throwIfNullOrUndefined } from "../internal/throwIf";
import { ILazyValue } from "../helpers/types";
import { _pureAssign, _pureRef } from "../internal/treeshake_helpers";
import { forEachOwnKey } from "./forEachOwnKey";
import { _objCreateNull, _objGetOwnPropertyDescriptor, _objGetPrototypeOf } from "../internal/own_props";

/**
 * Definition of the Property Descriptor mappings for the objDefine functions.
 * If a descriptor has neither of value, writable, get and set keys, it is treated as a data descriptor.
 * If a descriptor has both [value or writable] and [get or set] keys, an exception is thrown, even when a key's value
 * is `undefined` (like `Object.defineProperty`, and an `l` is a getter), eg. `{ g: getter, v: undefined }` and
 * `{ v: undefined, g: undefined }` throw a `TypeError`.
 * An `undefined` `c` or `e` is treated as not specified (so it is `true`), and with an `l` an `undefined` `g` or `s`
 * keeps the lazy value's getter or setter, otherwise (like `Object.defineProperty`) a key whose value is `undefined`
 * is used, eg. `{ v: undefined }` replaces the value of an existing property and `{ g: undefined }` defines an
 * accessor without a getter. This is since 0.20.1 (as in v0.16.0), 0.20.0 ignored an `undefined` `v`, `w`, `g` or
 * `s`, so eg. `{ v: undefined }` didn't change the value of an existing property and `{ g: getter, v: undefined }`
 * defined the getter.
 * Only the descriptor's own enumerable descriptor keys (`c`, `e`, `v`, `w`, `g` and `s`) and its own `l` are read, so its
 * other keys (eg. `constructor`) and inherited properties (eg. from `Object.prototype`, or from a prototype of
 * the descriptor) are ignored (since 0.20.0, previously an inherited `l` was used and the getter of every own key
 * was called), and like `Object.defineProperty` a `null` or `undefined` descriptor throws a `TypeError` and an
 * error thrown by the getter of a descriptor key is thrown (so nothing is defined).
 * @since 0.6.0
 * @group Object
 */
export interface ObjDefinePropDescriptor<V = any> {
    /**
     * Identifies if this property should be configurable (true) when this value is set to false,
     * - the type of this property cannot be changed between data property and accessor property, and
     * - the property may not be deleted, and
     * - other attributes of its descriptor cannot be changed (however, if it's a data descriptor with writable: true,
     * the value can be changed, and writable can be changed to false).
     * Defaults to true.
     */
    c?: boolean;

    /**
     * Identifies if this property will be visible during enumeration of the properties on the corresponding object.
     * Defaults to true.
     */
    e?: boolean;

    /**
     * __data descriptor__
     * The value associated with the property. Can be any valid JavaScript value (number, object, function, etc.).
     * Defaults to undefined.
     */
    v?: V;

    /**
     * A Lazy value instance which will be used to return the value, this will be wrapped in a getter function.
     * @since 0.9.4
     */
    l?: ILazyValue<V>;

    /**
     * true if the value associated with the property may be changed with an assignment operator. Defaults to false.
     */
    w?: boolean;

    /**
     * A function which serves as a getter for the property, or undefined if there is no getter. When the property
     * is accessed, this function is called without arguments and with this set to the object through which the
     * property is accessed (this may not be the object on which the property is defined due to inheritance). The
     * return value will be used as the value of the property. Defaults to undefined.
     */
    g?(): V;

    /**
     * A function which serves as a setter for the property, or undefined if there is no setter. When the property
     * is assigned, this function is called with one argument (the value being assigned to the property) and with
     * this set to the object through which the property is assigned. Defaults to undefined.
     * @param value - The value to set the property to.
     */
    s?(value: V): void;
}

/**
 * An object whose keys represent the names of properties to be defined or modified and whose values are objects
 * describing those properties. Each value in props must be either a data descriptor or an accessor descriptor;
 * it cannot be both (see {@link ObjDefinePropDescriptor} for more details).
 * @since 0.6.0
 * @group Object
 */
export type ObjDefinePropDescriptorMap = Record<PropertyKey, ObjDefinePropDescriptor>;

/**
 * @internal
 * @ignore
 * Mapping from ObjDefinePropDescriptor key to PropertyDescriptor key, the lazy value ("l") isn't included, as it is read
 * before the other keys (to create the getter and setter), so the loop in _createProp() skips it
 */
const propMap: { [key in "e" | "c" | "v" | "w" | "g" | "s"]: keyof PropertyDescriptor } = {
    e: "enumerable",
    c: "configurable",
    v: "value",
    w: "writable",
    g: "get",
    s: "set"
};

/**
 * @internal
 * @ignore
 * Helper to convert ObjDefinePropDescriptor into PropertyDescriptor
 * @param value - The prop descriptor to convert
 * @returns
 */
function _createProp(value: ObjDefinePropDescriptor): PropertyDescriptor {
    // Like Object.defineProperty() a null or undefined descriptor throws (it is not annotated as having no side effects,
    // as the check is part of what it does, unlike eg. readArgs() where an unused call can be removed)
    _throwIfNullOrUndefined(value);

    // Object.defineProperty() also reads the inherited properties of the descriptor, so it has no prototype (and only
    // the own properties of the value are used), so a property added to Object.prototype (eg. by prototype pollution
    // of "value", "get" or "l") can't change the defined property
    let prop: PropertyDescriptor = _objCreateNull();
    prop[propMap["c"]] = prop[propMap["e"]] = true;

    if (objHasOwn(value, "l")) {
        let lazyValue = value.l;
        if (lazyValue) {
            // Assign a getter function to return the value when requested, a getter ("g") takes precedence
            prop.get = () => lazyValue.v;

            // If it has a setter then expose it as well, a setter ("s") takes precedence
            // The setter is only read from the descriptor's own "set", rather than an inherited one
            let desc = _objGetOwnPropertyDescriptor(lazyValue, "v");
            if (desc && objHasOwn(desc, "set") && desc.set) {
                prop.set = (newValue: any) => {
                    lazyValue.v = newValue;
                };
            }
        }
    }

    // Only the own keys of the value which are own keys of the propMap are read (an allow-list), so an unexpected key
    // such as "constructor" (whose getter isn't called) or one added to Object.prototype (eg. Object.prototype.x =
    // "get") can't map to a descriptor key.
    // The value has been checked above, so its keys are read without the checks of objForEachKey() (the keys of a
    // primitive, eg. the indexes of a string, aren't in the propMap). Like Object.defineProperty() an error thrown by the
    // getter of a descriptor key is thrown (objForEachKey() skips the key, which would define the property with that
    // key's default, eg. an enumerable property, or an undefined value rather than a getter)
    for (const key in value) {
        // Only assign properties that are own keys of the value and are present in the propMap (so not the lazy key "l")
        if (objHasOwn(value, key) && objHasOwn(propMap, key)) {
            // As in v0.16.0 an undefined value keeps the current one (the default true for "c" / "e", or the lazy
            // getter / setter for "g" / "s"), otherwise the key is added as undefined, eg. { v: undefined } replaces
            // the value of an existing property. The descriptor has no prototype, so nothing inherited is read
            let propKey = propMap[key as keyof typeof propMap];
            let propValue = value[key as keyof ObjDefinePropDescriptor];
            prop[propKey] = isStrictUndefined(propValue) ? prop[propKey] : propValue;
        }
    }

    return prop;
}

/**
 * Defines a new property directly on an object, or modifies an existing property on an object, and returns the object.
 * This is a wrapper for [Object.defineProperty](https://developer.mozilla.org/en-US/docs/web/javascript/reference/global_objects/object/defineproperty)
 *
 * This method allows a precise addition to or modification of a property on an object. Normal property addition through
 * assignment creates properties which show up during property enumeration (for...in loop or objKeys method), whose
 * values may be changed, and which may be deleted. This method allows these extra details to be changed from their
 * defaults. By default, properties added using objDefineProp() are not writable, not enumerable, and not configurable.
 *
 * Property descriptors present in objects come in two main flavors: data descriptors and accessor descriptors. A data
 * descriptor is a property that has a value, which may or may not be writable. An accessor descriptor is a property
 * described by a getter-setter pair of functions. A descriptor must be one of these two flavors; it cannot be both.
 *
 * This is an alias for Object.defineProperty
 * @function
 * @group Object
 * @param target - The object on which to define the property.
 * @param key - The name or Symbol of the property to be defined or modified.
 * @param descriptor - The descriptor for the property being defined or modified.
 * @returns The object that was passed to the function with the new or updated property.
 */
export const objDefineProp: <T>(target: T, key: PropertyKey, descriptor: PropertyDescriptor & ThisType<any>) => T = (/*#__PURE__*/_pureRef<typeof Object.defineProperty>(ObjClass as any, "defineProperty"));

/**
 * The objDefineProperties() method defines new or modifies existing properties directly on an object, returning the object.
 * This is a wrapper for [Object.defineProperties](https://developer.mozilla.org/en-US/docs/Web/JavaScript/Reference/Global_Objects/Object/defineProperties)
 * @function
 * @since 0.6.0
 * @group Object
 * @param target - The object on which to define or modify properties.
 * @param props - An object whose keys represent the names of properties to be defined or modified and whose values are
 * objects describing those properties. Each value in props must be either a data descriptor or an accessor descriptor;
 * it cannot be both (see {@link ObjDefinePropDescriptorMap} for more details).
 * @returns
 */
export const objDefineProperties: <T>(target: T, props: PropertyDescriptorMap & ThisType<any>) => T = (/*#__PURE__*/_pureRef<typeof Object.defineProperties>(ObjClass as any, "defineProperties"));

/**
 * Try to define a get object property accessor for the target object, if a function is past as the value this will
 * be assumed to be a getter function and NOT the value.
 * @deprecated It is recommended that you use {@link objDefine} instead {@link objDefineGet} or {@link objDefineAccessors}
 * as it provides a deterministic way for identifying whether the value is a value or a function rather than wrapping any
 * function value in another function.
 * @group Object
 * @param target - The object on which to define the property.
 * @param key - The name of the property to be defined or modified
 * @param value - The value or a function that returns the value
 * @param configurable - Can the value be changed, defaults to true.
 * @param enumerable - Should this get property be enumerable, defaults to true.
 * @returns The object that was passed to the function
 */
export function objDefineGet<T, V = any>(target: T, key: PropertyKey, value: (() => V) | V, configurable?: boolean, enumerable?: boolean): T {
    return objDefineProp(target, key, _createProp({
        e: enumerable,
        c: configurable,
        [isFunction(value) ? "g" : "v"]: value
    }));
}

/**
 * Try to define get/set object property accessors for the target object/prototype, this will provide compatibility with
 * existing API definition when run within an ES5+ container that supports accessors but still enable the code to be loaded
 * and executed in an ES3 container, providing basic IE8 compatibility.
 * @deprecated It is recommended that you use {@link objDefine} instead {@link objDefineAccessors} as this internally creates
 * the {@link ObjDefinePropDescriptor} definition based on your provided arguments. And only using a minimum set of functions
 * reduces your overall bundle size.
 * @group Object
 * @param target - The object on which to define the property.
 * @param prop - The name of the property to be defined or modified.
 * @param getProp - The getter function to wire against the getter.
 * @param setProp - The setter function to wire against the setter.
 * @param configurable - Can the value be changed, defaults to true
 * @param enumerable - Should this get property be enumerable, defaults to true.
 * @returns The object that was passed to the function
 */
export function objDefineAccessors<T, V = any>(target: T, prop: PropertyKey, getProp?: (() => V) | null, setProp?: ((v: V) => void) | null, configurable?: boolean, enumerable?: boolean): T {
    let desc: ObjDefinePropDescriptor = {
        e: enumerable,
        c: configurable
    };

    if (getProp) {
        desc.g = getProp;
    }

    if (setProp) {
        desc.s = setProp;
    }
    
    return objDefineProp(target, prop, _createProp(desc));
}

/**
 * The objDefine() method defines a new or modifies an existing single property accessors for the target object based
 * on the configuration defined for the propDesc argument of type {@link ObjDefinePropDescriptor}. This will call
 * {@link objDefineProp} after creating the required PropertyDescriptor populating defaults for the propDesc values.
 * Note, the default values (true) for `configurable` and `enumerable` are different from the defaults provided by objDefineProp.
 * @since 0.6.0
 * @group Object
 * @param target - The object on which to define the property.
 * @param key - The name of the property to be defined or modified
 * @param propDesc - An object which defines the Property Descriptor mappings for the mapping.
 * @returns The target object.
 */
export function objDefine<T>(target: T, key: keyof T, propDesc: ObjDefinePropDescriptor): T {
    return objDefineProp(target, key, _createProp(propDesc));
}

/**
 * @internal
 * @ignore
 * The attributes of the property which {@link _defineProp} defines, combined into one number as it is smaller (in each
 * minified call) than passing each one
 */
export const enum _ePropFlags {
    Writable = 1,
    Enumerable = 2,
    Configurable = 4,

    /**
     * Writable, enumerable and configurable, like a property which is added by assigning it
     */
    All = Writable | Enumerable | Configurable,

    /**
     * The value is the getter of the property (which can't be combined with Writable)
     */
    Getter = 8
}

/**
 * @internal
 * @ignore
 * Defines a property with a value, or a getter and an optional setter, using a descriptor without a prototype (like
 * objDefine()), so a property added to Object.prototype (eg. "get", "set" or "writable") can't change the property or stop
 * it being defined, without adding objDefine() to the bundles which only use eg. getDeferred, arrWith or the polyfills
 * (which is also why the names aren't read from the propMap). Only the flags which are set are in the descriptor, so (like
 * Object.defineProperty()) any other attribute is false for a new property and keeps its value for an existing one, while
 * a getter always replaces the setter (also when there isn't one).
 * @param target - The object to define the property on
 * @param key - The key of the property
 * @param value - The value of the property, or its getter with the Getter flag
 * @param flags - The {@link _ePropFlags} of the property
 * @param setter - The setter of the property, only used with the Getter flag
 * @returns The target
 */
export function _defineProp<T>(target: T, key: PropertyKey, value: any, flags?: number, setter?: (value: any) => void): T {
    let prop: PropertyDescriptor = _objCreateNull();
    if (flags & _ePropFlags.Getter) {
        prop.get = value;
        prop.set = setter;
    } else {
        prop.value = value;
    }

    (flags & _ePropFlags.Writable) && (prop.writable = true);
    (flags & _ePropFlags.Enumerable) && (prop.enumerable = true);
    (flags & _ePropFlags.Configurable) && (prop.configurable = true);

    return objDefineProp(target, key, prop);
}

/**
 * @internal
 * @ignore
 * Adds (or replaces) the key of the target as an own data property (writable, enumerable and configurable), like the
 * native CreateDataPropertyOrThrow() used by the functions which create an object (eg. `Object.fromEntries()`), so an
 * inherited setter or read-only property (eg. "__proto__" or one added to Object.prototype) doesn't stop it being added
 * (or change the prototype). The value is defined (see {@link _defineProp}) when the target "has" the key (it is
 * inherited or a duplicate, which is rare) or when the key is an object (so it is converted once, by the runtime, eg.
 * its Symbol.toPrimitive / toString()), otherwise (for a new `{}` whose prototype chain is the default one) it is
 * assigned, as defining every value is ~65x slower than assigning it.
 * @param target - The object to add the property to
 * @param key - The key of the property
 * @param value - The value of the property
 */
export function _setOwnValue(target: any, key: any, value: any): void {
    let keyType = typeof key;
    if ((key && (keyType === OBJECT || keyType === FUNCTION)) || key in target) {
        _defineProp(target, key, value, _ePropFlags.All);
    } else {
        target[key as any] = value;
    }
}

/**
 * @internal
 * @ignore
 * Adds the value to the end of the array (created by the caller, eg. a new `[]`), or at the index of an array which
 * was created with its length (eg. by polyArrWith, as adding each value to the end is ~2x slower), as an own property,
 * like the native functions which create an array (eg. `Array.from()`), so a setter or read-only property of the same
 * index on `Array.prototype` (or `Object.prototype`) doesn't stop it being added. The value is only defined when the
 * array "has" the index, which is when it is inherited (which is rare), as defining every value is ~65x slower than
 * assigning it, or when the prototype of Array.prototype has been changed (eg. to a Proxy, which would see the "in"
 * check and the assignment, while the native functions don't use the prototypes).
 * @param theArray - The array to add the value to
 * @param value - The value to add
 * @param idx - The index of the value, the values must be added in order from 0, defaults to the end of the array
 * @param isDefine - Always define the value (eg. for an array which was created by a constructor or species, which is
 * defined like the native functions, so a TypeError is thrown when it can't be)
 */
export function _pushOwnValue<T>(theArray: T[], value: T, idx: number = theArray[LENGTH], isDefine?: boolean): void {
    // The prototype of Array.prototype is checked for every value, as a callback or getter (eg. a mapFn) can change it
    // between them. Without the ES5 Object.getPrototypeOf (eg. ES3) it can't be changed, so it is the default one. The
    // (usual) assignment is inline, as this is called for every value (calling _setOwnValue() for each one is ~10-25%
    // slower)
    if (isDefine || (_objGetPrototypeOf && _objGetPrototypeOf(ArrProto) !== ObjProto) || idx in theArray) {
        _defineProp(theArray, idx, value, _ePropFlags.All);
    } else {
        theArray[idx] = value;
    }
}

/**
 * The objDefineProps() method defines new or modifies existing properties directly for the target object using the keys
 * and configuration from the propDescMap argument. This will call {@link objDefineProperties} after creating the required
 * PropertyDescriptorMap from the propDescMap values. Only the own enumerable (string and symbol) keys of the
 * propDescMap are used, a key whose getter throws is skipped, and (like Object.defineProperties) a null or undefined
 * propDescMap throws a TypeError, and an error thrown by the getter of a descriptor key of one of its descriptors
 * is thrown (as every descriptor is read first, nothing is defined). Since 0.20.0 a key whose getter throws is skipped (its error was thrown) and a null
 * or undefined propDescMap also throws without `Object.getOwnPropertySymbols`, eg. on IE (it returned the target).
 * Note, the default values (true) for `configurable` and `enumerable` are different from the defaults provided by objDefineProperties.
 * @since 0.6.0
 * @group Object
 * @param target - The object on which to define or modify properties.
 * @param propDescMap - An object whose keys represent the names of properties to be defined or modified and whose values are
 * objects describing those properties. Each value in props must be either a data descriptor or an accessor descriptor;
 * it cannot be both (see {@link ObjDefinePropDescriptorMap} for more details).
 * @returns The target object.
 */
export function objDefineProps<T>(target: T, propDescMap: ObjDefinePropDescriptorMap) {
    // Like Object.defineProperties a null or undefined propDescMap throws (forEachOwnKey would skip it)
    _throwIfNullOrUndefined(propDescMap);

    // The map has no prototype, so (like Object.defineProperties) a "__proto__" key (eg. from JSON.parse) is defined, and
    // a read-only property of Object.prototype (eg. when it is frozen) doesn't stop a key being added
    let props: PropertyDescriptorMap = _objCreateNull();

    // Each own enumerable key (string and symbol) is used, like Object.defineProperties, and (like objForEachKey) a key
    // whose getter throws is skipped
    forEachOwnKey(propDescMap, (key, value: ObjDefinePropDescriptor) => {
        props[key as any] = _createProp(value);
    });

    return objDefineProperties(target, props);
}
