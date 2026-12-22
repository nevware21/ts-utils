/*
 * @nevware21/ts-utils
 * https://github.com/nevware21/ts-utils
 *
 * Copyright (c) 2026 NevWare21 Solutions LLC
 * Licensed under the MIT license.
 */

// Checks that Rollup can't replace the result of a function annotated as having no side effects (#__NO_SIDE_EFFECTS__)
// with a wrong value (#724). Rollup 4.9.2 and later (and Vite 5, 6 and 7) don't read the body of an annotated function
// which nothing else includes (eg. from a module which is marked as having no side effects, or a lazily loaded one), so
// for a call whose result is only tested (eg. `if (arrUnique(values)[0])`) Rollup uses the first value of the variable
// which the function returns (eg. the `[]` before any value is added) and removes the call and the function. Rollup 3.30
// to 4.30 did the same in other setups too (eg. for getPerformance() in a module which has side effects). A function with
// two or more returns which aren't all the same variable has an unknown result in every Rollup release, so its result is
// never replaced.
//
// So in each module bundle (lib/dist/<build>/mod of the es5, es6, es2020, es2022 and esnext builds) an annotated function,
// and each function which the result of one comes from (a function called in its return, also through a variable, eg.
// the function which _getGlobalInstFn() returns), must not have a single return (or only returns of the same variable)
// whose value reads a variable whose first value is a constant (none, `undefined`, a literal, `[]` or `{}`) and which then
// changes (it is assigned, or the `[]` or `{}` is changed through a property or passed to a function). A parameter which
// the function assigns, or changes through a property (not a computed key) or one of its functions (eg. push()), counts
// too, as Rollup 4.19 and later take the call's argument for its value. A variable whose first value is the result of a
// call isn't checked.
//
// Rollup and esbuild take any comment before a function which holds the annotation's text as the annotation. So in each
// build the number of functions with the annotation (a comment of only `/*#__NO_SIDE_EFFECTS__*/`) must be the same as
// the number of texts of it, and more than 0, as a comment which only names it, or another form of it, isn't checked.
//
// Usage: node lib/test/annotated-result-check.js   (after the build)

"use strict";

const fs = require("fs");
const path = require("path");
const ts = require("typescript");

const libRoot = path.join(__dirname, "..");
const ANNOTATION = /^\/\*\s*[#@]__NO_SIDE_EFFECTS__\s*\*\/$/;
const ANNOTATION_TEXT = /[#@]__NO_SIDE_EFFECTS__/g;
const CONSTANT_TEXT = /^(null|true|false|undefined|void 0|!?[01]|-?\d+(\.\d+)?)$/;

const problems = [];
const failures = [];
let checked = 0;

["es5", "es6", "es2020", "es2022", "esnext"].forEach((build) => {
    const file = path.join(libRoot, "dist", build, "mod", "ts-utils.js");
    const text = fs.readFileSync(file, "utf8");
    const source = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true);
    (source.parseDiagnostics || []).forEach((diagnostic) => {
        const line = source.getLineAndCharacterOfPosition(diagnostic.start).line + 1;
        problems.push(`dist/${build}/mod/ts-utils.js:${line} can't be parsed: ${ts.flattenDiagnosticMessageText(diagnostic.messageText, " ")}`);
    });

    // The scope (the file or a function) which a variable declared by the node belongs to (ES5 has no block scopes,
    // and in the later builds a variable which is returned has no other variable with the same name in its function)
    function getScope(node) {
        let parent = node.parent;
        while (parent && !ts.isFunctionLike(parent) && !ts.isSourceFile(parent)) {
            parent = parent.parent;
        }

        return parent;
    }

    // The variables, parameters and functions of each scope
    const scopes = new Map();
    function addVariable(scope, name, details) {
        if (!scopes.has(scope)) {
            scopes.set(scope, new Map());
        }

        scopes.get(scope).set(name, details);
    }

    (function declare(node) {
        if (ts.isVariableDeclaration(node) && ts.isIdentifier(node.name)) {
            addVariable(getScope(node), node.name.text, { init: node.initializer, assigned: [] });
        } else if (ts.isParameter(node) && ts.isIdentifier(node.name)) {
            addVariable(node.parent, node.name.text, { param: true, assigned: [] });
        } else if (ts.isFunctionDeclaration(node) && node.name) {
            addVariable(getScope(node), node.name.text, { fn: node, assigned: [] });
        }

        ts.forEachChild(node, declare);
    })(source);

    function resolve(identifier) {
        let scope = getScope(identifier);
        while (scope) {
            const variables = scopes.get(scope);
            if (variables && variables.has(identifier.text)) {
                return variables.get(identifier.text);
            }

            scope = ts.isSourceFile(scope) ? null : getScope(scope);
        }

        return null;
    }

    function isAssignment(node) {
        return ts.isBinaryExpression(node) && node.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && node.operatorToken.kind <= ts.SyntaxKind.LastAssignment;
    }

    // The variable whose value (or a property of it) an expression is, eg. `result` for `result[idx].value`
    function getBaseVariable(expr) {
        while (ts.isPropertyAccessExpression(expr) || ts.isElementAccessExpression(expr) || ts.isParenthesizedExpression(expr)) {
            expr = expr.expression;
        }

        return ts.isIdentifier(expr) ? resolve(expr) : null;
    }

    // Whether Rollup can tell which property an access is, ie. it isn't a computed key (eg. `target[itSymbol]`, after
    // which Rollup knows none of the properties)
    function isKnownKey(access) {
        return !ts.isElementAccessExpression(access) || ts.isLiteralExpression(access.argumentExpression);
    }

    // How each variable changes after it is declared: it is assigned, changed through a property or one of its functions
    // (`keyChanged` when Rollup can tell which), or passed to a function
    (function findChanges(node) {
        if (isAssignment(node)) {
            const variable = getBaseVariable(node.left);
            if (variable) {
                if (ts.isIdentifier(node.left)) {
                    variable.assigned.push(node.right);
                } else {
                    variable.changed = true;
                    variable.keyChanged = variable.keyChanged || isKnownKey(node.left);
                }
            }
        } else if ((ts.isPrefixUnaryExpression(node) || ts.isPostfixUnaryExpression(node)) &&
                (node.operator === ts.SyntaxKind.PlusPlusToken || node.operator === ts.SyntaxKind.MinusMinusToken)) {
            const variable = getBaseVariable(node.operand);
            if (variable) {
                if (ts.isIdentifier(node.operand)) {
                    variable.assigned.push(node);
                } else {
                    variable.changed = true;
                    variable.keyChanged = variable.keyChanged || isKnownKey(node.operand);
                }
            }
        } else if (ts.isCallExpression(node)) {
            // A `[]` or `{}` which is passed to a function or whose function is called (eg. push()) may be changed by it
            node.arguments.forEach((arg) => {
                const variable = ts.isIdentifier(arg) ? resolve(arg) : null;
                variable && (variable.passed = true);
            });

            if (ts.isPropertyAccessExpression(node.expression) || ts.isElementAccessExpression(node.expression)) {
                const variable = getBaseVariable(node.expression.expression);
                if (variable) {
                    variable.changed = true;
                    variable.keyChanged = variable.keyChanged || isKnownKey(node.expression);
                }
            }
        }

        ts.forEachChild(node, findChanges);
    })(source);

    // Whether Rollup can take the first value of each variable for its value: the first value is a constant (none, a
    // literal, `[]`, `{}` or a variable whose value is a literal which never changes, eg. EMPTY) and the value changes,
    // or it is a parameter (whose first value is the call's argument) which the function assigns, or changes through a
    // property or one of its functions (eg. push()) which Rollup can tell
    scopes.forEach((variables) => variables.forEach((variable) => {
        const init = variable.init;
        const constVariable = init && ts.isIdentifier(init) ? resolve(init) : null;
        const isConstant = !init || ts.isLiteralExpression(init) || ts.isArrayLiteralExpression(init) || ts.isObjectLiteralExpression(init) ||
            CONSTANT_TEXT.test(init.getText()) || !!(constVariable && constVariable.init && !constVariable.assigned.length &&
            (ts.isLiteralExpression(constVariable.init) || CONSTANT_TEXT.test(constVariable.init.getText())));

        variable.replaceable = variable.param ? variable.assigned.length > 0 || !!variable.keyChanged : !variable.fn && isConstant &&
            (variable.assigned.length > 0 || (!!init && !!(variable.changed || variable.passed) && (ts.isArrayLiteralExpression(init) || ts.isObjectLiteralExpression(init))));
    }));

    // The identifiers and calls whose value is (part of) the value of an expression, eg. `result` and `values()` for
    // `result || values().length`, but not a call's arguments
    function getValueNodes(expr, output) {
        if (!expr) {
            return output;
        }

        if (ts.isIdentifier(expr) || ts.isCallExpression(expr) || ts.isNewExpression(expr)) {
            output.push(expr);
        } else if (ts.isParenthesizedExpression(expr) || ts.isTypeOfExpression(expr) || ts.isPropertyAccessExpression(expr) || ts.isElementAccessExpression(expr)) {
            getValueNodes(expr.expression, output);
        } else if (ts.isPrefixUnaryExpression(expr)) {
            getValueNodes(expr.operand, output);
        } else if (ts.isBinaryExpression(expr)) {
            if (expr.operatorToken.kind !== ts.SyntaxKind.CommaToken && !isAssignment(expr)) {
                getValueNodes(expr.left, output);
            }

            getValueNodes(expr.right, output);
        } else if (ts.isConditionalExpression(expr)) {
            [expr.condition, expr.whenTrue, expr.whenFalse].forEach((part) => getValueNodes(part, output));
        } else if (ts.isTemplateExpression(expr)) {
            expr.templateSpans.forEach((span) => getValueNodes(span.expression, output));
        } else if (ts.isArrayLiteralExpression(expr)) {
            expr.elements.forEach((element) => getValueNodes(element, output));
        } else if (ts.isObjectLiteralExpression(expr)) {
            expr.properties.forEach((prop) => ts.isPropertyAssignment(prop) && getValueNodes(prop.initializer, output));
        }

        return output;
    }

    // The values of the function's own returns (an arrow function's expression body is its return)
    function getReturns(fn) {
        if (!ts.isBlock(fn.body)) {
            return [fn.body];
        }

        const returns = [];
        (function findReturns(node) {
            if (ts.isReturnStatement(node)) {
                returns.push(node.expression);
            }

            !ts.isFunctionLike(node) && ts.forEachChild(node, findReturns);
        })(fn.body);

        return returns;
    }

    function skipParentheses(expr) {
        while (expr && ts.isParenthesizedExpression(expr)) {
            expr = expr.expression;
        }

        return expr;
    }

    function asFunction(expr) {
        expr = skipParentheses(expr);
        return expr && (ts.isFunctionExpression(expr) || ts.isArrowFunction(expr)) ? expr : null;
    }

    // The functions which the value of an expression may be: a function, a variable which is (or is assigned) one, or
    // the functions returned by a call (eg. the function which _getGlobalInstFn() returns)
    const fnValues = new Map();
    function getFunctionValues(expr) {
        if (fnValues.has(expr)) {
            return fnValues.get(expr);
        }

        // A value which refers back to itself while it is being resolved has no other functions
        fnValues.set(expr, []);
        const found = new Set();
        getValueNodes(expr, []).forEach((node) => {
            if (ts.isIdentifier(node)) {
                const variable = resolve(node);
                if (variable) {
                    variable.fn && found.add(variable.fn);
                    [variable.init].concat(variable.assigned).forEach((value) => {
                        const fn = asFunction(value);
                        fn ? found.add(fn) : value && getFunctionValues(value).forEach((other) => found.add(other));
                    });
                }
            } else {
                getFunctionValues(node.expression).forEach((callee) => getReturns(callee).forEach((value) => {
                    const fn = asFunction(value);
                    fn ? found.add(fn) : value && getFunctionValues(value).forEach((other) => found.add(other));
                }));
            }
        });

        fnValues.set(expr, Array.from(found));
        return fnValues.get(expr);
    }

    // The annotated functions, and the functions which their results come from: those called in a return, directly or
    // in the first value or an assignment of a variable which a return reads
    const toCheck = new Set();
    const pending = [];
    function addFunction(fn) {
        if (fn && fn.body && !toCheck.has(fn)) {
            toCheck.add(fn);
            pending.push(fn);
        }
    }

    function addCallees(expr) {
        getValueNodes(expr, []).forEach((node) => {
            if (!ts.isIdentifier(node)) {
                getFunctionValues(node.expression).forEach(addFunction);
            }
        });
    }

    let annotated = 0;
    (function findAnnotated(node) {
        if (ts.isFunctionLike(node) && (ts.getLeadingCommentRanges(text, node.getFullStart()) || []).some((range) => ANNOTATION.test(text.substring(range.pos, range.end)))) {
            annotated++;
            addFunction(node);
        }

        ts.forEachChild(node, findAnnotated);
    })(source);

    const texts = (text.match(ANNOTATION_TEXT) || []).length;
    if (!annotated || annotated !== texts) {
        problems.push(`dist/${build}/mod/ts-utils.js has ${annotated} functions with the annotation (a comment of only /*#__NO_SIDE_EFFECTS__*/) and ${texts} ` +
            "texts of it: Rollup and esbuild take any comment which holds the text for the annotation, so don't name it in another comment");
    }

    while (pending.length) {
        getReturns(pending.pop()).forEach((value) => {
            addCallees(value);
            getValueNodes(value, []).forEach((node) => {
                const variable = ts.isIdentifier(node) ? resolve(node) : null;
                if (variable && !variable.fn) {
                    [variable.init].concat(variable.assigned).forEach(addCallees);
                }
            });
        });
    }

    toCheck.forEach((fn) => {
        checked++;
        let returns = getReturns(fn).map(skipParentheses);
        if (returns.length > 1 && returns.every((value) => value && ts.isIdentifier(value) && value.text === returns[0].text)) {
            // Rollup 4.65 and later take returns which are all the same variable (also in parentheses) for one
            returns = returns.slice(0, 1);
        }

        if (returns.length === 1 && returns[0]) {
            const names = getValueNodes(returns[0], []).filter((node) => {
                const variable = ts.isIdentifier(node) ? resolve(node) : null;
                return variable && variable.replaceable;
            }).map((node) => node.text);
            if (names.length) {
                let named = fn;
                while (named && !(ts.isFunctionDeclaration(named) && named.name)) {
                    named = named.parent;
                }

                const name = named ? named.name.text + (named === fn ? "" : " (a function inside it)") : "(a function)";
                const line = source.getLineAndCharacterOfPosition(fn.getStart()).line + 1;
                failures.push(`dist/${build}/mod/ts-utils.js:${line} ${name} returns the value of ${Array.from(new Set(names)).join(", ")}`);
            }
        }
    });
});

if (problems.length || failures.length) {
    problems.forEach((problem) => console.error(problem));
    if (failures.length) {
        console.error("Rollup (eg. 4.9.2 and later) can replace the result of these functions with the first value of a variable (#724):");
        failures.forEach((failure) => console.error("  " + failure));
        console.error("Give each a second return whose value isn't the same variable, eg. an early return of [] or EMPTY, or a return inside the branch which sets the value");
    }

    process.exit(1);
}

console.log(`annotated-result-check: ${checked} annotated functions and functions their results come from, in 5 builds, none can be replaced with a variable's first value`);
