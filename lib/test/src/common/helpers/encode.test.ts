/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2022 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

import { assert } from "@nevware21/tripwire-chai";
import {
    encodeAsHtml, encodeAsJson, normalizeJsName, encodeAsBase64, decodeBase64, encodeAsBase64Url,
    decodeBase64Url, encodeAsHex, decodeHex, encodeAsUri, decodeUri, _encodeBase64Polyfill,
    _decodeBase64Polyfill
} from "../../../../src/helpers/encode";
import { getGlobal } from "../../../../src/helpers/environment";
import { strContains } from "../../../../src/string/includes";
import { strRepeat } from "../../../../src/string/repeat";

describe("encodeAsJson helper", () => {
    it("null/undefined", () => {
        assert.equal(encodeAsJson(null), "null");
        assert.equal(encodeAsJson(undefined), undefined);
    });

    it("string values", () => {
        assert.equal(encodeAsJson("null"), "\"null\"");
        assert.equal(encodeAsJson("undefined"), "\"undefined\"");
        assert.equal(encodeAsJson("abc"), "\"abc\"");
        assert.equal(encodeAsJson("abc.123"), "\"abc.123\"");
        assert.equal(encodeAsJson("321-abc"), "\"321-abc\"");
        assert.equal(encodeAsJson("Hello darkness, my \"old\" friend..."), "\"Hello darkness, my \\\"old\\\" friend...\"");
        assert.equal(encodeAsJson("Hello: Darkness"), "\"Hello: Darkness\"");
        assert.equal(encodeAsJson("Hello\\u003A Darkness"), "\"Hello\\\\u003A Darkness\"");
        assert.equal(encodeAsJson("`!@#$%^&*()_-+=[]{}:;'<>?"), "\"\\u0060!@#$%^&*()_-+=[]{}:;\\u0027<>?\"");
        assert.equal(encodeAsJson("0"), "\"0\"", "Checking '0'");
        assert.equal(encodeAsJson("1"), "\"1\"", "Checking '1'");
        assert.equal(encodeAsJson("aa"), "\"aa\"", "Checking 'aa'");
        assert.equal(encodeAsJson(0), "0", "Checking 0");
        assert.equal(encodeAsJson(1), "1", "Checking 1");
        assert.equal(encodeAsJson(""), "\"\"", "Checking ''");
        assert.equal(encodeAsJson("true"), "\"true\"", "Checking 'true'");
        assert.equal(encodeAsJson("false"), "\"false\"", "Checking 'false'");
    });

    it("non-string values", () => {
        assert.equal(encodeAsJson({}), "{}");
        assert.equal(encodeAsJson({
            Hello: "Darkness"
        }), "{\"Hello\":\"Darkness\"}");

        let dt = new Date();
        assert.equal(encodeAsJson(dt), JSON.stringify(dt));
        //assert.equal(encodeAsJson(_dummyFunction), true, "Checking _dummyFunction");
        assert.equal(encodeAsJson([]), "[]", "Checking []");
        assert.equal(encodeAsJson(["A"]), "[\"A\"]", "Checking ['A']");
        assert.equal(encodeAsJson([0]), "[0]", "Checking [0]");
        assert.equal(encodeAsJson([false]), "[false]", "Checking [false]");
        assert.equal(encodeAsJson(new Array(1)), "[null]", "Checking new Array(1)");
        assert.equal(encodeAsJson(true), "true", "Checking true");
        assert.equal(encodeAsJson(false), "false", "Checking false");
    });

    it("invalid values", () => {
        let invalid = {
            a: {
                b: 1
            },
            c: null as any
        };
        invalid.c = invalid;

        let invalidJson = encodeAsJson(invalid);
        assert.ok(strContains(invalidJson, "[object Error]"), "Contains Error: " + invalidJson);
        assert.ok(strContains(invalidJson, "circular structure"), "Contains circular structure " + invalidJson);
    });

    it("returns the error of a value which can't be converted as a JSON string which can be parsed", () => {
        let circular: any = { a: 1 };
        circular.self = circular;
        let throwingToJson = {
            toJSON: () => {
                throw new Error("A \"quoted\" message\nwith a line break");
            }
        };

        let circularJson = encodeAsJson(circular);
        let circularError = JSON.parse(circularJson);
        assert.equal(typeof circularError, "string", "Parses to a string: " + circularJson);
        assert.ok(strContains(circularError, "circular structure"), "Contains circular structure " + circularError);

        // The quotes and line break of the message and stack (which dumpObj includes) don't stop it being parsed
        let toJsonError = JSON.parse(encodeAsJson(throwingToJson));
        assert.equal(typeof toJsonError, "string");
        assert.ok(strContains(toJsonError, "quoted"), "Contains the message " + toJsonError);
        assert.ok(strContains(toJsonError, "with a line break"), "Contains the message " + toJsonError);
    });
});

describe("normalizeJsName", () => {
    it("null / undefined", () => {
        assert.equal(normalizeJsName(null as any), "null");
        assert.equal(normalizeJsName(undefined as any), "undefined");
    });

    it("basic non-camel names", () => {
        assert.equal(normalizeJsName("HelloDarkness"), "HelloDarkness");
        assert.equal(normalizeJsName("Hello Darkness"), "Hello_Darkness");
        assert.equal(normalizeJsName("hello Darkness"), "hello_Darkness");
        assert.equal(normalizeJsName("hello Darkness"), "hello_Darkness");
        assert.equal(normalizeJsName("hello.Darkness"), "hello_Darkness");
        assert.equal(normalizeJsName("hello-Darkness"), "hello_Darkness");
        assert.equal(normalizeJsName("hello_Darkness"), "hello_Darkness");
        assert.equal(normalizeJsName("abc-123"), "abc_123");
        assert.equal(normalizeJsName("0abc0"), "0abc0");
        assert.equal(normalizeJsName("\"HelloDarkness\""), "_HelloDarkness_");
        assert.equal(normalizeJsName("\"Hello Darkness\""), "_Hello_Darkness_");
        assert.equal(normalizeJsName("\"hello Darkness\""), "_hello_Darkness_");
        assert.equal(normalizeJsName("\"hello Darkness\""), "_hello_Darkness_");
        assert.equal(normalizeJsName("\"hello .,#[]Darkness\""), "_hello______Darkness_");
    });

    it("basic camel names - true", () => {
        assert.equal(normalizeJsName("HelloDarkness", true), "helloDarkness");
        assert.equal(normalizeJsName("Hello Darkness", true), "helloDarkness");
        assert.equal(normalizeJsName("hello Darkness", true), "helloDarkness");
        assert.equal(normalizeJsName("hello Darkness", true), "helloDarkness");
        assert.equal(normalizeJsName("hello.Darkness", true), "helloDarkness");
        assert.equal(normalizeJsName("hello-Darkness", true), "helloDarkness");
        assert.equal(normalizeJsName("hello_Darkness", true), "helloDarkness");
        assert.equal(normalizeJsName("abc-123", true), "abc123");
        assert.equal(normalizeJsName("0abc0", true), "0abc0");
        assert.equal(normalizeJsName("\"HelloDarkness\"", true), "helloDarkness");
        assert.equal(normalizeJsName("\"Hello Darkness\"", true), "helloDarkness");
        assert.equal(normalizeJsName("hello \"Darkness\"", true), "helloDarkness");
        assert.equal(normalizeJsName("hello \"Darkness\"", true), "helloDarkness");
        assert.equal(normalizeJsName("\"hello .,#[]Darkness\"", true), "helloDarkness");
    });

    it("basic camel names - false", () => {
        assert.equal(normalizeJsName("HelloDarkness", false), "HelloDarkness");
        assert.equal(normalizeJsName("Hello Darkness", false), "HelloDarkness");
        assert.equal(normalizeJsName("hello Darkness", false), "HelloDarkness");
        assert.equal(normalizeJsName("hello Darkness", false), "HelloDarkness");
        assert.equal(normalizeJsName("hello.Darkness", false), "HelloDarkness");
        assert.equal(normalizeJsName("hello-Darkness", false), "HelloDarkness");
        assert.equal(normalizeJsName("hello_Darkness", false), "HelloDarkness");
        assert.equal(normalizeJsName("abc-123", false), "Abc123");
        assert.equal(normalizeJsName("0abc0", false), "0abc0");
        assert.equal(normalizeJsName("\"HelloDarkness\"", false), "HelloDarkness");
        assert.equal(normalizeJsName("\"Hello Darkness\"", false), "HelloDarkness");
        assert.equal(normalizeJsName("hello \"Darkness\"", false), "HelloDarkness");
        assert.equal(normalizeJsName("hello \"Darkness\"", false), "HelloDarkness");
        assert.equal(normalizeJsName("\"hello .,#[]Darkness\"", false), "HelloDarkness");
    });
});

describe("encodeAsHtml", () => {
    it("null / undefined", () => {
        assert.equal(encodeAsHtml(null as any), "null");
        assert.equal(encodeAsHtml(undefined as any), "undefined");
    });

    it("basic encoding names", () => {
        assert.equal(encodeAsHtml("HelloDarkness"), "HelloDarkness");
        assert.equal(encodeAsHtml("Hello Darkness"), "Hello Darkness");
        assert.equal(encodeAsHtml("hello Darkness"), "hello Darkness");
        assert.equal(encodeAsHtml("hello Darkness"), "hello Darkness");
        assert.equal(encodeAsHtml("hello.Darkness"), "hello.Darkness");
        assert.equal(encodeAsHtml("hello-Darkness"), "hello-Darkness");
        assert.equal(encodeAsHtml("hello_Darkness"), "hello_Darkness");
        assert.equal(encodeAsHtml("abc-123"), "abc-123");
        assert.equal(encodeAsHtml("0abc0"), "0abc0");
        assert.equal(encodeAsHtml("\"HelloDarkness\""), "&quot;HelloDarkness&quot;");
        assert.equal(encodeAsHtml("\"Hello Darkness\""), "&quot;Hello Darkness&quot;");
        assert.equal(encodeAsHtml("\"hello Darkness\""), "&quot;hello Darkness&quot;");
        assert.equal(encodeAsHtml("\"hello Darkness\""), "&quot;hello Darkness&quot;");
        assert.equal(encodeAsHtml("\"hello .,#<[]>Darkness\""), "&quot;hello .,#&lt;[]&gt;Darkness&quot;");
    });

    it("Basic html encoding", () => {
        assert.equal(encodeAsHtml("<script src=\"javascript:alert('Hello');\"></script>"), "&lt;script src=&quot;javascript:alert(&#39;Hello&#39;);&quot;&gt;&lt;/script&gt;");
    });
});

describe("encodeAsBase64 / decodeBase64", () => {
    it("null / undefined / empty string", () => {
        assert.equal(encodeAsBase64(null as any), "");
        assert.equal(encodeAsBase64(undefined as any), "");
        assert.equal(encodeAsBase64(""), "");
        assert.equal(decodeBase64(""), "");
    });

    it("decodeBase64 of null / undefined", () => {
        assert.equal(decodeBase64(null as any), "");
        assert.equal(decodeBase64(undefined as any), "");
    });

    it("basic string encoding/decoding", () => {
        assert.equal(encodeAsBase64("Hello"), "SGVsbG8=");
        assert.equal(decodeBase64("SGVsbG8="), "Hello");
        
        assert.equal(encodeAsBase64("Hello World"), "SGVsbG8gV29ybGQ=");
        assert.equal(decodeBase64("SGVsbG8gV29ybGQ="), "Hello World");
        
        assert.equal(encodeAsBase64("A"), "QQ==");
        assert.equal(decodeBase64("QQ=="), "A");
        
        assert.equal(encodeAsBase64("AB"), "QUI=");
        assert.equal(decodeBase64("QUI="), "AB");
        
        assert.equal(encodeAsBase64("ABC"), "QUJD");
        assert.equal(decodeBase64("QUJD"), "ABC");
    });

    it("round-trip encoding/decoding", () => {
        let values = ["", "a", "ab", "abc", "test123", "The quick brown fox", "~!@#$%^&*()"];
        for (let i = 0; i < values.length; i++) {
            let val = values[i];
            assert.equal(decodeBase64(encodeAsBase64(val)), val, "Failed for: " + val);
        }
    });
});

describe("encodeAsBase64Url / decodeBase64Url", () => {
    it("null / undefined / empty string", () => {
        assert.equal(encodeAsBase64Url(null as any), "");
        assert.equal(encodeAsBase64Url(undefined as any), "");
        assert.equal(encodeAsBase64Url(""), "");
        assert.equal(decodeBase64Url(""), "");
    });

    it("decodeBase64Url of null / undefined", () => {
        assert.equal(decodeBase64Url(null as any), "");
        assert.equal(decodeBase64Url(undefined as any), "");
    });

    it("URL safe encoding/decoding", () => {
        assert.equal(encodeAsBase64Url("Hello"), "SGVsbG8");
        assert.equal(decodeBase64Url("SGVsbG8"), "Hello");
        
        assert.equal(encodeAsBase64Url("Hello World"), "SGVsbG8gV29ybGQ");
        assert.equal(decodeBase64Url("SGVsbG8gV29ybGQ"), "Hello World");
    });

    it("special character handling for URL safety", () => {
        // Test strings that produce + or / in standard base64
        let values = ["", "?>>", "test"];
        for (let i = 0; i < values.length; i++) {
            let val = values[i];
            let encoded = encodeAsBase64Url(val);
            // Should not contain +, /, or =
            assert.ok(!encoded.includes("+"), "Should not contain + in: " + encoded);
            assert.ok(!encoded.includes("/"), "Should not contain / in: " + encoded);
            assert.ok(!encoded.includes("="), "Should not contain = in: " + encoded);
            assert.equal(decodeBase64Url(encoded), val, "Failed round-trip for: " + val);
        }
    });
});

describe("encodeAsHex / decodeHex", () => {
    it("null / undefined / empty string", () => {
        assert.equal(encodeAsHex(null as any), "");
        assert.equal(encodeAsHex(undefined as any), "");
        assert.equal(encodeAsHex(""), "");
        assert.equal(decodeHex(""), "");
    });

    it("basic hex encoding/decoding", () => {
        assert.equal(encodeAsHex("A"), "41");
        assert.equal(decodeHex("41"), "A");
        
        assert.equal(encodeAsHex("Hello"), "48656c6c6f");
        assert.equal(decodeHex("48656c6c6f"), "Hello");
        
        assert.equal(encodeAsHex("test"), "74657374");
        assert.equal(decodeHex("74657374"), "test");
        
        assert.equal(encodeAsHex("0"), "30");
        assert.equal(decodeHex("30"), "0");
    });

    it("round-trip hex encoding/decoding", () => {
        let values = ["", "a", "Hello", "Test123", "The quick brown fox"];
        for (let i = 0; i < values.length; i++) {
            let val = values[i];
            assert.equal(decodeHex(encodeAsHex(val)), val, "Failed for: " + val);
        }
    });

    it("special characters in hex", () => {
        assert.equal(encodeAsHex("!@#"), "214023");
    });
});

describe("encodeAsUri / decodeUri", () => {
    it("null / undefined / empty string", () => {
        assert.equal(encodeAsUri(null as any), "");
        assert.equal(encodeAsUri(undefined as any), "");
        assert.equal(encodeAsUri(""), "");
        assert.equal(decodeUri(""), "");
    });

    it("decodeUri of null / undefined", () => {
        assert.equal(decodeUri(null as any), "");
        assert.equal(decodeUri(undefined as any), "");
    });

    it("returns the value when it can't be encoded or decoded", () => {
        assert.equal(encodeAsUri("\uD800"), "\uD800", "an unpaired surrogate can't be encoded");
        assert.equal(decodeUri("%"), "%", "a % without two hex digits can't be decoded");
        assert.equal(decodeUri("%E0%A4%A"), "%E0%A4%A", "an incomplete UTF-8 sequence can't be decoded");
    });

    it("basic URI encoding/decoding", () => {
        assert.equal(encodeAsUri("Hello"), "Hello");
        assert.equal(decodeUri("Hello"), "Hello");
        
        assert.equal(encodeAsUri("Hello World"), "Hello%20World");
        assert.equal(decodeUri("Hello%20World"), "Hello World");
        
        assert.equal(encodeAsUri("a+b=c"), "a%2Bb%3Dc");
        assert.equal(decodeUri("a%2Bb%3Dc"), "a+b=c");
    });

    it("special URI characters", () => {
        assert.ok(encodeAsUri("?") !== "?");
        assert.equal(decodeUri(encodeAsUri("?")), "?");
        
        assert.ok(encodeAsUri("&") !== "&");
        assert.equal(decodeUri(encodeAsUri("&")), "&");
        
        assert.ok(encodeAsUri("#") !== "#");
        assert.equal(decodeUri(encodeAsUri("#")), "#");
    });

    it("round-trip URI encoding/decoding", () => {
        let values = ["", "test", "hello world", "a=b&c=d", "test?query=1"];
        for (let i = 0; i < values.length; i++) {
            let val = values[i];
            assert.equal(decodeUri(encodeAsUri(val)), val, "Failed for: " + val);
        }
    });
});

describe("Base64 Polyfill Coverage - Iteration & Padding", () => {
    it("various input lengths to exercise polyfill iteration", () => {
        // Test different lengths to ensure all code paths are hit
        for (let len = 1; len <= 30; len++) {
            let str = "";
            for (let i = 0; i < len; i++) {
                str += String.fromCharCode((i % 26) + 65); // A-Z cycle
            }
            let encoded = encodeAsBase64(str);
            let decoded = decodeBase64(encoded);
            assert.equal(decoded, str, "Round-trip failed for length: " + len);
        }
    });

    it("padding scenarios 1 byte (1 mod 3)", () => {
        // Lengths: 1, 4, 7, 10... should have 2 padding chars
        assert.equal(decodeBase64(encodeAsBase64("A")), "A");
        assert.equal(decodeBase64(encodeAsBase64("ABCD")), "ABCD");
        assert.equal(decodeBase64(encodeAsBase64("ABCDEFG")), "ABCDEFG");
        assert.equal(decodeBase64(encodeAsBase64("ABCDEFGHIJ")), "ABCDEFGHIJ");
    });

    it("padding scenarios 2 bytes (2 mod 3)", () => {
        // Lengths: 2, 5, 8, 11... should have 1 padding char
        assert.equal(decodeBase64(encodeAsBase64("AB")), "AB");
        assert.equal(decodeBase64(encodeAsBase64("ABCDE")), "ABCDE");
        assert.equal(decodeBase64(encodeAsBase64("ABCDEFGH")), "ABCDEFGH");
        assert.equal(decodeBase64(encodeAsBase64("ABCDEFGHIJK")), "ABCDEFGHIJK");
    });

    it("padding scenarios 0 bytes (0 mod 3)", () => {
        // Lengths: 3, 6, 9, 12... should have no padding
        assert.equal(decodeBase64(encodeAsBase64("ABC")), "ABC");
        assert.equal(decodeBase64(encodeAsBase64("ABCDEF")), "ABCDEF");
        assert.equal(decodeBase64(encodeAsBase64("ABCDEFGHI")), "ABCDEFGHI");
        assert.equal(decodeBase64(encodeAsBase64("ABCDEFGHIJKL")), "ABCDEFGHIJKL");
    });

    it("all ASCII characters", () => {
        // Test ASCII range to ensure polyfill handles all byte values
        let ascii = "";
        for (let i = 32; i < 127; i++) {
            ascii += String.fromCharCode(i);
        }
        let encoded = encodeAsBase64(ascii);
        let decoded = decodeBase64(encoded);
        assert.equal(decoded, ascii, "Failed for ASCII 32-126");
    });

    it("special byte values across full range", () => {
        // Test with various byte values (0-255 range)
        let binaryStr = "";
        for (let i = 0; i < 256; i++) {
            binaryStr += String.fromCharCode(i);
        }
        let encoded = encodeAsBase64(binaryStr);
        let decoded = decodeBase64(encoded);
        assert.equal(decoded, binaryStr, "Failed for full byte range 0-255");
    });

    it("large input to validate iteration logic", () => {
        // Test with larger inputs - 3000 bytes
        let large = "";
        for (let i = 0; i < 3000; i++) {
            large += String.fromCharCode((i % 256));
        }
        let encoded = encodeAsBase64(large);
        let decoded = decodeBase64(encoded);
        assert.equal(decoded, large, "Failed for large 3000-byte input");
    });

    it("repeated characters at different lengths", () => {
        // Ensures polyfill iteration works with repetitive data
        for (let len = 1; len <= 50; len++) {
            let str = strRepeat("X", len);
            assert.equal(decodeBase64(encodeAsBase64(str)), str, "Failed for " + len + " X's");
        }
    });

    it("polyfill cache initialization persistence", () => {
        // Verify cache works correctly across multiple calls
        let values = ["hello", "world", "test123", "base64encoding"];
        for (let i = 0; i < values.length; i++) {
            let val = values[i];
            let encoded = encodeAsBase64(val);
            let decoded = decodeBase64(encoded);
            assert.equal(decoded, val, "Failed for: " + val);
        }
    });

    it("inputs generating base64 special chars", () => {
        // Ensure proper handling of +, /, = in output
        let testCases = [
            "Q@@@@"
        ];
        for (let i = 0; i < testCases.length; i++) {
            let val = testCases[i];
            let encoded = encodeAsBase64(val);
            let decoded = decodeBase64(encoded);
            assert.equal(decoded, val, "Failed for: " + val);
        }
    });
});

describe("Base64 Polyfill Verification Against Native Implementation", () => {
    // Check if native implementations are available
    let hasNativeBase64 = typeof btoa !== "undefined" && typeof atob !== "undefined";

    if (hasNativeBase64) {
        it("_encodeBase64Polyfill matches native btoa encoding", () => {
            let testStrings = [
                "",
                "A",
                "AB",
                "ABC",
                "Hello",
                "Hello World",
                "The quick brown fox jumps over the lazy dog",
                "test123!@#$%^&*()",
                "0",
                "01",
                "012",
                "0123456789"
            ];

            for (let i = 0; i < testStrings.length; i++) {
                let str = testStrings[i];
                let polyfillResult = _encodeBase64Polyfill(str);
                let nativeResult = btoa(str);
                assert.equal(polyfillResult, nativeResult, "Polyfill encode mismatch for: " + str);
            }
        });

        it("_decodeBase64Polyfill matches native atob decoding", () => {
            let testStrings = [
                "",
                "QQ==",
                "QUI=",
                "QUJD",
                "SGVsbG8=",
                "SGVsbG8gV29ybGQ=",
                "VGhlIHF1aWNrIGJyb3duIGZveCBqdW1wcyBvdmVyIHRoZSBsYXp5IGRvZw==",
                "dGVzdDEyMyFAIyQlXiYqKCk="
            ];

            for (let i = 0; i < testStrings.length; i++) {
                let str = testStrings[i];
                let polyfillResult = _decodeBase64Polyfill(str);
                let nativeResult = atob(str);
                assert.equal(polyfillResult, nativeResult, "Polyfill decode mismatch for: " + str);
            }
        });

        it("Polyfill encode/decode round-trip matches native", () => {
            let testStrings = [
                "",
                "a",
                "ab",
                "abc",
                "test",
                "Hello World",
                "The quick brown fox",
                "!@#$%^&*()",
                "0",
                "01",
                "012"
            ];

            for (let i = 0; i < testStrings.length; i++) {
                let original = testStrings[i];
                
                // Test polyfill consistency
                let polyfillEncoded = _encodeBase64Polyfill(original);
                let polyfillDecoded = _decodeBase64Polyfill(polyfillEncoded);
                assert.equal(polyfillDecoded, original, "Polyfill round-trip failed for: " + original);

                // Test native consistency
                let nativeEncoded = btoa(original);
                let nativeDecoded = atob(nativeEncoded);
                assert.equal(nativeDecoded, original, "Native round-trip failed for: " + original);

                // Test polyfill matches native
                assert.equal(polyfillEncoded, nativeEncoded, "Polyfill/native encode mismatch for: " + original);
                assert.equal(polyfillDecoded, nativeDecoded, "Polyfill/native decode mismatch for: " + original);
            }
        });

        it("Polyfill handles all byte values 0-255", () => {
            // Create string with all possible byte values
            let allBytes = "";
            for (let i = 0; i < 256; i++) {
                allBytes += String.fromCharCode(i);
            }

            let polyfillEncoded = _encodeBase64Polyfill(allBytes);
            let nativeEncoded = btoa(allBytes);
            assert.equal(polyfillEncoded, nativeEncoded, "Polyfill/native mismatch for byte range 0-255");

            let polyfillDecoded = _decodeBase64Polyfill(nativeEncoded);
            assert.equal(polyfillDecoded, allBytes, "Polyfill cannot decode native output for byte range");
        });

        it("Polyfill handles various input lengths to test padding", () => {
            // Test lengths 0-30 to ensure padding is correct
            for (let len = 0; len <= 30; len++) {
                let str = strRepeat("X", len);
                let polyfillEncoded = _encodeBase64Polyfill(str);
                let nativeEncoded = btoa(str);
                assert.equal(polyfillEncoded, nativeEncoded, "Padding mismatch for length: " + len);
            }
        });

        it("Polyfill handles large inputs consistently with native", () => {
            // Test with a 10KB input
            let large = "";
            for (let i = 0; i < 10000; i++) {
                large += String.fromCharCode(i % 256);
            }

            let polyfillEncoded = _encodeBase64Polyfill(large);
            let nativeEncoded = btoa(large);
            assert.equal(polyfillEncoded, nativeEncoded, "Large input encoding mismatch");

            let polyfillDecoded = _decodeBase64Polyfill(polyfillEncoded);
            assert.equal(polyfillDecoded, large, "Large input round-trip failed");
        });

        it("Polyfill decode works with both uppercase and standard characters", () => {
            // Generate some base64 and verify polyfill can decode it
            let testStrings = ["test", "hello world", "The quick brown fox"];
            
            for (let i = 0; i < testStrings.length; i++) {
                let original = testStrings[i];
                let nativeEncoded = btoa(original);
                let polyfillDecoded = _decodeBase64Polyfill(nativeEncoded);
                assert.equal(polyfillDecoded, original, "Polyfill cannot decode native encoding for: " + original);
            }
        });

        it("Polyfill encode produces output that native atob can decode", () => {
            let testStrings = ["", "a", "ab", "abc", "Hello", "Test123!"];
            
            for (let i = 0; i < testStrings.length; i++) {
                let original = testStrings[i];
                let polyfillEncoded = _encodeBase64Polyfill(original);
                let nativeDecoded = atob(polyfillEncoded);
                assert.equal(nativeDecoded, original, "Native atob cannot decode polyfill output for: " + original);
            }
        });
    } else {
        // Fallback if native implementations aren't available (very rare)
        it("Native btoa/atob are available", () => {
            assert.ok(hasNativeBase64, "Native btoa/atob should be available in this environment");
        });
    }
});

describe("encoding text which is not Latin-1", () => {
    const texts = [
        "\u20AC",
        "Price: \u20AC5",
        "\u65E5\u672C\u8A9E",
        "caf\u00E9 \u20AC",
        "\uD83D\uDE00",
        "a\uD83D\uDE00b\u20AC",
        "100% \u20AC",
        "%41 %E2%82%AC \u20AC",
        "\u0100",
        "\uFFFF",
        "\uD7FF\uE000",
        "\uFEFF",
        "\uFEFFabc",
        "\xEF\xBB\xBF",
        "\xEF\xBB\xBFabc"
    ];

    function _roundTrip(name: string, encode: (value: string) => string, decode: (value: string) => string) {
        it("round trips with " + name, () => {
            for (let lp = 0; lp < texts.length; lp++) {
                assert.equal(decode(encode(texts[lp])), texts[lp], "Text index " + lp);
            }
        });
    }

    _roundTrip("hex", encodeAsHex, decodeHex);
    _roundTrip("base64", encodeAsBase64, decodeBase64);
    _roundTrip("base64url", encodeAsBase64Url, decodeBase64Url);

    it("encodes as the UTF-8 byte order mark followed by the UTF-8 bytes", () => {
        assert.equal(encodeAsHex("\u20AC"), "efbbbfe282ac");
        assert.equal(encodeAsBase64("\u20AC"), "77u/4oKs");
        assert.equal(encodeAsBase64Url("\u20AC"), "77u_4oKs");
        assert.equal(encodeAsHex("\uD83D\uDE00"), "efbbbff09f9880", "A surrogate pair is a single 4 byte character");
    });

    it("encodes an unpaired surrogate as U+FFFD like TextEncoder", () => {
        assert.equal(decodeHex(encodeAsHex("\uD83D")), "\uFFFD");
        assert.equal(decodeHex(encodeAsHex("\uDE00x")), "\uFFFDx");
        assert.equal(decodeBase64(encodeAsBase64("a\uD83Db\uDE00\uD83D\uDE00")), "a\uFFFDb\uFFFD\uD83D\uDE00");
        assert.equal(encodeAsHex("\uD83D"), "efbbbfefbfbd");
    });

    it("does not change the encoding of Latin-1 text", () => {
        assert.equal(encodeAsHex("Hello"), "48656c6c6f");
        assert.equal(encodeAsHex("\u00E9"), "e9");
        assert.equal(encodeAsHex("\u00FF"), "ff");
        assert.equal(encodeAsBase64("\u00E9"), "6Q==");
        assert.equal(encodeAsBase64("caf\u00E9"), "Y2Fm6Q==");
        assert.equal(decodeHex("e9"), "\u00E9");
        assert.equal(decodeBase64("6Q=="), "\u00E9");
    });

    it("does not change how values without the marker are decoded", () => {
        assert.equal(decodeHex("e282ac"), "\xE2\x82\xAC");
        assert.equal(decodeBase64("4oKs"), "\xE2\x82\xAC");
        assert.equal(decodeHex("c3a9"), "\xC3\xA9");
    });

    it("returns the bytes when the marker is not followed by valid UTF-8", () => {
        assert.equal(decodeHex("efbbbf"), "\xEF\xBB\xBF", "Only the marker");
        assert.equal(decodeHex("efbbbfff"), "\xEF\xBB\xBF\xFF", "Invalid byte");
        assert.equal(decodeHex("efbbbfe282"), "\xEF\xBB\xBF\xE2\x82", "Truncated sequence");
        assert.equal(decodeHex("efbbbfc0af"), "\xEF\xBB\xBF\xC0\xAF", "Overlong 2 byte sequence");
        assert.equal(decodeHex("efbbbfe08080"), "\xEF\xBB\xBF\xE0\x80\x80", "Overlong 3 byte sequence");
        assert.equal(decodeHex("efbbbff0808080"), "\xEF\xBB\xBF\xF0\x80\x80\x80", "Overlong 4 byte sequence");
        assert.equal(decodeHex("efbbbff4908080"), "\xEF\xBB\xBF\xF4\x90\x80\x80", "Above the maximum code point");
    });

    it("decodes text with a byte order mark from another encoder", () => {
        assert.equal(decodeHex("efbbbf48656c6c6f"), "Hello");
        assert.equal(decodeBase64("77u/SGVsbG8="), "Hello");
    });

    (typeof atob === "function" ? it : it.skip)("decodes unpadded and wrapped values as the native function does", () => {
        // A browser rejects the native function when called with the wrong `this`, which used the polyfill instead
        assert.equal(decodeBase64("QQ"), "A");
        assert.equal(decodeBase64("SGVs\nbG8="), "Hello");
    });
});

describe("base64 polyfills give the same results as atob() and btoa()", () => {
    const decodeValues = [
        "", "QQ", "QQ=", "QQ==", "QUI", "QUI=", "QUJD", "QUJDRA", "SGVsbG8=", "SGVs\nbG8=", " SGVs bG8= ", "SGVs\tbG8\r\n",
        "SGVs\fbG8", "Q", "QQ===", "QQ=Q", "QQ==QQ==", "=", "==", "====", "A===", "AA=", "AB==", "@@@@", "a", "abc!",
        "_-__", "+/+/", "Zm9v\u00A0YmFy", "Zm9v\u000BYmFy", "77u/4oKs"
    ];

    function _result(fn: (value: string) => string, value: string): string {
        try {
            return JSON.stringify(fn(value));
        } catch (e) {
            return "throws";
        }
    }

    it("decodes like the documented atob() rules", () => {
        assert.equal(_decodeBase64Polyfill("QQ"), "A", "The padding is optional");
        assert.equal(_decodeBase64Polyfill("QUI"), "AB");
        assert.equal(_decodeBase64Polyfill("SGVs\nbG8="), "Hello", "ASCII whitespace is ignored");
        assert.equal(_decodeBase64Polyfill(" S G V s\tb G 8 = \r\n"), "Hello");
        assert.equal(_result(_decodeBase64Polyfill, "@@@@"), "throws", "An invalid character throws");
        assert.equal(_result(_decodeBase64Polyfill, "a"), "throws", "A single remaining character throws");
        assert.equal(_result(_decodeBase64Polyfill, "QQ=Q"), "throws", "Padding before the end throws");
    });

    (typeof atob === "function" ? it : it.skip)("decodes the same values as the native atob()", () => {
        for (let lp = 0; lp < decodeValues.length; lp++) {
            const value = decodeValues[lp];
            assert.equal(_result(_decodeBase64Polyfill, value), _result((theValue) => atob(theValue), value), "Value " + JSON.stringify(value));
        }
    });

    (typeof btoa === "function" ? it : it.skip)("encodes the same values as the native btoa()", () => {
        let allBytes = "";
        for (let lp = 0; lp < 256; lp++) {
            allBytes += String.fromCharCode(lp);
        }

        const values = ["", "a", "ab", "abc", "abcd", allBytes, "\u00FF\u00FE"];
        for (let lp = 0; lp < values.length; lp++) {
            assert.equal(_result(_encodeBase64Polyfill, values[lp]), _result((theValue) => btoa(theValue), values[lp]), "Value index " + lp);
        }
    });
});

describe("decoding a value which isn't valid Base64", () => {
    it("decodeBase64 returns the value as-is", () => {
        assert.equal(decodeBase64("@@@@"), "@@@@");
        assert.equal(decodeBase64("a"), "a");
        assert.equal(decodeBase64("QQ=Q"), "QQ=Q");
    });

    it("decodeBase64Url returns the value as-is", () => {
        assert.equal(decodeBase64Url("@@@@"), "@@@@");
        assert.equal(decodeBase64Url("a"), "a");
        assert.equal(decodeBase64Url("ab$c"), "ab$c");
    });

    it("decodes unpadded and wrapped values", () => {
        assert.equal(decodeBase64("SGVsbG8"), "Hello");
        assert.equal(decodeBase64("SGVs\r\nbG8="), "Hello");
        assert.equal(decodeBase64Url("SGVsbG8"), "Hello");
        assert.equal(decodeBase64Url("SGVs\nbG8"), "Hello");
        assert.equal(decodeBase64Url("_-8"), "\u00FF\u00EF");
    });

    it("uses the polyfill when the native atob() throws, eg. one which is stricter about the padding or whitespace", () => {
        const gbl: any = getGlobal();
        const nativeAtob = gbl.atob;
        gbl.atob = function (value: string) {
            if (value.length % 4 || /\s/.test(value)) {
                throw new Error("InvalidCharacterError");
            }

            return nativeAtob ? nativeAtob(value) : _decodeBase64Polyfill(value);
        };

        try {
            assert.equal(decodeBase64("SGVsbG8"), "Hello", "An unpadded value");
            assert.equal(decodeBase64("SGVs\r\nbG8="), "Hello", "A wrapped value");
            assert.equal(decodeBase64Url("SGVsbG8"), "Hello", "An unpadded URL-safe value");
            assert.equal(decodeBase64("@@@@"), "@@@@", "A value which isn't valid Base64 is still returned as-is");
        } finally {
            if (nativeAtob) {
                gbl.atob = nativeAtob;
            } else {
                delete gbl.atob;
            }
        }
    });
});
