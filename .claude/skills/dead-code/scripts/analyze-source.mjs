// Finds dead code that knip, tsc and eslint do not see:
//   - fields and methods that nobody reads
//   - code marked @deprecated, with the places that still use it
//   - commented-out code
// Only reads files, never changes them. Run from the project root:
//   node .claude/skills/dead-code/scripts/analyze-source.mjs [folder] [--include-tests] [--json]
import {relative, resolve, sep} from 'node:path';
import ts from 'typescript';

const args = process.argv.slice(2);
const asJson = args.includes('--json');
const includeTests = args.includes('--include-tests');
const root = process.cwd();
const scope = resolve(root, args.find((arg) => !arg.startsWith('--')) ?? 'src');

const configPath = ts.findConfigFile(root, ts.sys.fileExists);
if (!configPath) throw new Error('No tsconfig.json here. Run this from the project root.');
const config = ts.parseJsonConfigFileContent(ts.readConfigFile(configPath, ts.sys.readFile).config, ts.sys, root);
const program = ts.createProgram(config.fileNames, config.options);
const checker = program.getTypeChecker();

const files = program.getSourceFiles().filter((file) => !file.isDeclarationFile && !program.isSourceFileFromExternalLibrary(file));
const isTest = (file) => /\.(test|spec)\.[cm]?[jt]sx?$/.test(file.fileName);
const inScope = (file) => (file.fileName === scope || file.fileName.startsWith(scope + sep)) && (includeTests || !isTest(file));
const own = new Set(files);
const placeOf = (node, file = node.getSourceFile()) => `${relative(root, file.fileName)}:${file.getLineAndCharacterOfPosition(node.getStart(file)).line + 1}`;
const walk = (node, visit) => { visit(node); ts.forEachChild(node, (child) => walk(child, visit)); };

// --- Fields and methods nobody reads ---------------------------------------
// Compared by name, not by type: an object often travels under another type, so
// tracking types reports many fields that are in fact read. The price is that a
// dead field called `name` or `x` stays hidden while anything else has that name.

const readInCode = new Set();
const readInTests = new Set();
const strings = new Set(); // every word inside a string: it may be used as a key

const isOnlyWritten = (node) => {
  const {parent} = node;
  if (ts.isBinaryExpression(parent) && parent.left === node && parent.operatorToken.kind >= ts.SyntaxKind.FirstAssignment && parent.operatorToken.kind <= ts.SyntaxKind.LastAssignment) return ts.isExpressionStatement(parent.parent);
  return (ts.isPrefixUnaryExpression(parent) || ts.isPostfixUnaryExpression(parent)) && [ts.SyntaxKind.PlusPlusToken, ts.SyntaxKind.MinusMinusToken].includes(parent.operator) && ts.isExpressionStatement(parent.parent);
};
const WHOLE_OBJECT = /^(Object\.(keys|values|entries)|JSON\.stringify)$/;

for (const file of files) {
  const names = isTest(file) ? readInTests : readInCode;
  /** The whole object is read at once: listed, or indexed by a variable. */
  const readAll = (node) => {
    for (const symbol of checker.getPropertiesOfType(checker.getNonNullableType(checker.getTypeAtLocation(node)))) names.add(symbol.name);
    // A table typed as Record<string, ...> has no known keys, so take them from its value.
    const table = checker.getSymbolAtLocation(node)?.valueDeclaration;
    if (table && ts.isVariableDeclaration(table) && table.initializer && ts.isObjectLiteralExpression(table.initializer)) {
      for (const property of table.initializer.properties) if (property.name && !ts.isComputedPropertyName(property.name)) names.add(property.name.text);
    }
  };
  walk(file, (node) => {
    if (ts.isPropertyAccessExpression(node)) {
      if (!isOnlyWritten(node)) names.add(node.name.text);
    } else if (ts.isElementAccessExpression(node)) {
      if (ts.isStringLiteralLike(node.argumentExpression)) names.add(node.argumentExpression.text);
      else readAll(node.expression);
    } else if (ts.isBindingElement(node) && ts.isObjectBindingPattern(node.parent)) {
      const name = node.propertyName ?? node.name;
      if (ts.isIdentifier(name) || ts.isStringLiteral(name)) names.add(name.text);
    } else if (ts.isCallExpression(node) && WHOLE_OBJECT.test(node.expression.getText(file))) {
      for (const argument of node.arguments) readAll(argument);
    } else if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) {
      for (const word of node.text.match(/[\p{L}_$][\p{L}\p{N}_$]*/gu) ?? []) strings.add(word);
    }
  });
}

/** Options for three.js or the browser: the library reads them, not this code. */
const isForLibrary = (literal) => {
  // { ...(condition ? {a} : {}) } and similar: what matters is where the outer object goes.
  let outer = literal;
  while (ts.isParenthesizedExpression(outer.parent) || ts.isConditionalExpression(outer.parent) || ts.isSpreadAssignment(outer.parent) || (ts.isObjectLiteralExpression(outer.parent) && outer !== literal)) outer = outer.parent;
  if (outer !== literal && ts.isObjectLiteralExpression(outer) && isForLibrary(outer)) return true;
  const {parent} = literal;
  const isAssigned = ts.isCallExpression(parent) && parent.expression.getText() === 'Object.assign' && parent.arguments[0] !== literal;
  const context = isAssigned ? checker.getTypeAtLocation(parent.arguments[0]) : checker.getContextualType(literal);
  if (!context) return false;
  const type = checker.getNonNullableType(context);
  return Boolean(type.flags & ts.TypeFlags.Any) || (type.isUnion() ? type.types : [type]).some((one) => checker.getPropertiesOfType(one).some((symbol) => symbol.declarations?.some((place) => !own.has(place.getSourceFile()))));
};
const members = [];
const reported = new Set(); // a field is reported once per file, not at every object that has it
for (const file of files.filter(inScope)) {
  walk(file, (node) => {
    const isField = ts.isPropertySignature(node) || ts.isMethodSignature(node) || ts.isPropertyDeclaration(node) || ts.isMethodDeclaration(node) || ts.isGetAccessor(node) || ts.isPropertyAssignment(node) || ts.isShorthandPropertyAssignment(node);
    if (!isField || !ts.isIdentifier(node.name)) return;
    if (ts.isObjectLiteralExpression(node.parent) && isForLibrary(node.parent)) return;
    if (ts.canHaveModifiers(node) && ts.getModifiers(node)?.some((one) => one.kind === ts.SyntaxKind.OverrideKeyword)) return;
    const {text} = node.name;
    const key = `${file.fileName} ${text}`;
    if (readInCode.has(text) || reported.has(key)) return;
    reported.add(key);
    members.push({at: placeOf(node), name: text, note: readInTests.has(text) ? 'read only by tests' : strings.has(text) ? 'never read, but the name appears inside a string' : 'never read'});
  });
}

// --- Deprecated code --------------------------------------------------------

const deprecated = [];
for (const file of files.filter(inScope)) {
  walk(file, (node) => {
    const tag = ts.isVariableStatement(node) ? undefined : ts.getJSDocDeprecatedTag(node);
    if (!tag || !node.name || !ts.isIdentifier(node.name)) return;
    const symbol = checker.getSymbolAtLocation(node.name);
    const users = [];
    for (const other of files) {
      walk(other, (one) => {
        if (!ts.isIdentifier(one) || one.text !== node.name.text || one === node.name || ts.isImportSpecifier(one.parent) || ts.isExportSpecifier(one.parent)) return;
        let used = ts.isShorthandPropertyAssignment(one.parent) ? checker.getShorthandAssignmentValueSymbol(one.parent) : checker.getSymbolAtLocation(one);
        if (used && used.flags & ts.SymbolFlags.Alias) used = checker.getAliasedSymbol(used);
        if (used === symbol) users.push(placeOf(one));
      });
    }
    deprecated.push({at: placeOf(node), name: node.name.text, note: ts.getTextOfJSDocComment(tag.comment) ?? '', users});
  });
}

// --- Commented-out code -----------------------------------------------------

const CODE_LINE = /[;{}]\s*$|^\s*(import|export|const|let|var|return|if|for|while|function|type|await)\b.*[=({'"]|=>|^\s*[\w$.]+\([^)]*\)[;,]?\s*$|^\s*[\w$.[\]]+\s*[-+*/]?=\s*\S/;
const parses = (text) => {
  const attempt = (code) => ts.transpileModule(code, {reportDiagnostics: true, compilerOptions: {target: ts.ScriptTarget.ESNext}}).diagnostics.length === 0;
  return attempt(text) || attempt(`async () => {${text}\n}`) || attempt(`({${text}\n})`);
};
const commented = [];
for (const file of files.filter(inScope)) {
  const {text} = file;
  const comments = new Map();
  walk(file, (node) => {
    for (const range of [...(ts.getLeadingCommentRanges(text, node.getFullStart()) ?? []), ...(ts.getTrailingCommentRanges(text, node.getEnd()) ?? [])]) comments.set(range.pos, range);
  });
  const lineOf = (position) => file.getLineAndCharacterOfPosition(position).line + 1;
  const blocks = [];
  for (const range of [...comments.values()].sort((a, b) => a.pos - b.pos)) {
    if (text.startsWith('/**', range.pos)) continue; // documentation
    const isLine = range.kind === ts.SyntaxKind.SingleLineCommentTrivia;
    const body = isLine ? text.slice(range.pos + 2, range.end) : text.slice(range.pos + 2, range.end - 2).replace(/^\s*\* ?/gm, '');
    const last = blocks.at(-1);
    if (isLine && last?.isLine && last.to === lineOf(range.pos) - 1) { last.lines.push(body); last.to = lineOf(range.end); }
    else blocks.push({isLine, from: lineOf(range.pos), to: lineOf(range.end), lines: body.split('\n')});
  }
  const add = (from, to, lines) => commented.push({at: `${relative(root, file.fileName)}:${from}${to > from ? `-${to}` : ''}`, lines: to - from + 1, starts: lines.find((line) => line.trim())?.trim().slice(0, 90)});
  for (const {from, to, lines} of blocks) {
    const looksLikeCode = (some) => some.some((line) => CODE_LINE.test(line)) && parses(some.join('\n'));
    if (looksLikeCode(lines)) { add(from, to, lines); continue; }
    // Prose and code in one comment: look for the longest run of code lines.
    for (let start = 0; start < lines.length; start++) {
      let end = lines.length;
      while (end > start && !(CODE_LINE.test(lines[start]) && looksLikeCode(lines.slice(start, end)))) end--;
      if (end > start) { add(from + start, from + end - 1, lines.slice(start, end)); start = end - 1; }
    }
  }
}

// --- Output -----------------------------------------------------------------

if (asJson) console.log(JSON.stringify({members, deprecated, commented}, null, 2));
else {
  console.log(`Fields and methods nobody reads (${members.length})`);
  for (const one of members) console.log(`  ${one.at}  ${one.name}  ${one.note}`);
  console.log(`\nDeprecated code (${deprecated.length})`);
  for (const one of deprecated) console.log(`  ${one.at}  ${one.name}  ${one.users.length ? `still used: ${one.users.join(', ')}` : 'not used'}${one.note ? `  (${one.note})` : ''}`);
  console.log(`\nCommented-out code (${commented.length})`);
  for (const one of commented) console.log(`  ${one.at}  ${one.starts}`);
}
