const fs = require('fs');
const path = require('path');
const zlib = require('zlib');

// Configuration from your size-limit settings
const configs = [
  {
    name: "es5-min-full",
    path: "../bundle/es5/umd/ts-utils.min.js",
    limit: 49.25 * 1024, // 49.25 kb in bytes
    compress: false
  },
  {
    name: "es6-min-full",
    path: "../bundle/es6/umd/ts-utils.min.js",
    limit: 45 * 1024, // 45 kb in bytes
    compress: false
  },
  {
    name: "es2020-min-full",
    path: "../bundle/es2020/umd/ts-utils.min.js",
    limit: 41.5 * 1024, // 41.5 kb in bytes
    compress: false
  },
  {
    name: "es2022-min-full",
    path: "../bundle/es2022/umd/ts-utils.min.js",
    limit: 40.75 * 1024, // 40.75 kb in bytes
    compress: false
  },
  {
    name: "es5-min-zip",
    path: "../bundle/es5/umd/ts-utils.min.js",
    limit: 19.25 * 1024, // 19.25 kb in bytes
    compress: true
  },
  {
    name: "es6-min-zip",
    path: "../bundle/es6/umd/ts-utils.min.js",
    limit: 18.25 * 1024, // 18.25 kb in bytes
    compress: true
  },
  {
    name: "es2020-min-zip",
    path: "../bundle/es2020/umd/ts-utils.min.js",
    limit: 16.5 * 1024, // 16.5 kb in bytes
    compress: true
  },
  {
    name: "es2022-min-zip",
    path: "../bundle/es2022/umd/ts-utils.min.js",
    limit: 16.25 * 1024, // 16.25 kb in bytes
    compress: true
  },
  {
    name: "es5-min-poly",
    path: "../bundle/es5/ts-polyfills-utils.min.js",
    limit: 14 * 1024, // 14 kb in bytes
    compress: false
  },
  {
    name: "es2015-min-poly",
    path: "../bundle/es6/ts-polyfills-utils-es2015.min.js",
    limit: 9.75 * 1024, // 9.75 kb in bytes
    compress: false
  },
  {
    name: "es2020-min-poly",
    path: "../bundle/es2020/ts-polyfills-utils-es2020.min.js",
    limit: 5.25 * 1024, // 5.25 kb in bytes
    compress: false
  },
  {
    name: "es2022-min-poly",
    path: "../bundle/es2022/ts-polyfills-utils-es2022.min.js",
    limit: 3.25 * 1024, // 3.25 kb in bytes
    compress: false
  },
  {
    name: "es5-min-poly-loader",
    path: "../bundle/es5/ts-polyfills-utils-loader.min.js",
    limit: 2.25 * 1024, // 2.25 kb in bytes
    compress: false
  }
];

// We'll skip the import check for es5-env as it's more complex

let passed = true;

console.log("\nChecking file sizes without time measurement:");
console.log("=============================================\n");

configs.forEach(config => {
  try {
    const filePath = path.join(__dirname, config.path);
    let content = fs.readFileSync(filePath);
    let size = content.length;
    let compressedSize = config.compress ? zlib.gzipSync(content).length : size;
    
    const finalSize = config.compress ? compressedSize : size;
    const limitKb = config.limit / 1024;
    const sizeKb = finalSize / 1024;
    
    const pass = finalSize <= config.limit;
    if (!pass) passed = false;
    
    console.log(
      `\x1b[36m${config.name}:\x1b[0m ${sizeKb.toFixed(2)} kB ${config.compress ? '(gzipped)' : ''}` +
      ` / limit ${limitKb.toFixed(2)} kB [${pass ? '\x1b[32mPASS\x1b[0m' : '\x1b[31mFAIL\x1b[0m'}]`
    );
  } catch (error) {
    console.error(`Error checking ${config.name}: ${error.message}`);
    passed = false;
  }
});

console.log("\n" + (passed ? "All size checks passed!" : "Some size checks failed."));
process.exit(passed ? 0 : 1);