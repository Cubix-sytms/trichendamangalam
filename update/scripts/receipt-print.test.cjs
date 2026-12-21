// Run with: node --test scripts/receipt-print.test.cjs
// Execute the actual TypeScript print methods with a captured window/document.
// Angular construction, browser rendering and API access are deliberately unnecessary.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const billing = 'src/app/features/Billing/';
const utility = fs.readFileSync(path.join(root, 'src/app/shared/utils/receipt-print.utils.ts'), 'utf8');
const helperExports = {};
vm.runInNewContext(ts.transpileModule(utility, {
  compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS },
}).outputText, { exports: helperExports });
const { groupRowsByVazhipad } = helperExports;

function loadMethods(file, methods, globals = {}) {
  const source = ts.createSourceFile(file, fs.readFileSync(path.join(root, file), 'utf8'),
    ts.ScriptTarget.Latest, true);
  const component = source.statements.find(ts.isClassDeclaration);
  const selected = component.members.filter(member =>
    ts.isMethodDeclaration(member) && methods.includes(member.name.getText(source)));
  assert.equal(selected.length, methods.length, 'All tested methods must exist');
  const code = `class UnderTest { ${selected.map(member => member.getText(source)).join('\n')} }`;
  return vm.runInNewContext(`${ts.transpileModule(code, {
    compilerOptions: { target: ts.ScriptTarget.ES2022 },
  }).outputText}\nnew UnderTest();`, { groupRowsByVazhipad, console: { log() {} }, ...globals });
}

function entry(overrides = {}) {
  return {
    Name: 'REPEATED_DEVOTEE', Star: 'Aswathy', Name2: '', Star2: '',
    Vazhipad: 'vazhipad1', Vazhid: '1', Prethista: 'Shiva', Prathista: 'Shiva',
    Qty: '1', Rate: '25', Amount: '25', TotalAmt: 75,
    FromDate: '2026-11-14', ToDate: '2026-11-14',
    Fdate: '2026-11-14', Tdate: '2026-11-14', VazhipadDate: '2026-11-14',
    VM_SingleReceipt: 'N', SingleReceipt: 'N', ...overrides,
  };
}

const layouts = [
  ...['printReceiptsDotmetrix', 'printReceiptsThermal', 'printReceiptslaserA4_4',
    'printReceipts', 'printReceiptsinkJet', 'laserReciptPrinter', 'printDonationReceipt']
    .map(method => ({ file: 'fixedbottom/fixedbottom.component.ts', method, duplicate: false })),
  ...['printReceiptsDotmetrix', 'printReceiptsThermal', 'printReceiptslaserA4_4', 'printReceipts']
    .map(method => ({ file: 'search-by-bill-number/search-by-bill-number.component.ts', method, duplicate: true })),
];

function render(layout, rows, configure = () => {}) {
  // Saved bill responses provide numeric rates/amounts; new booking forms use strings.
  if (layout.duplicate) rows = rows.map(row => ({ ...row, Rate: Number(row.Rate), Amount: Number(row.Amount) }));
  let html = '';
  const printWindow = { document: { open() {}, close() {}, write(content) { html += content; } },
    focus() {}, print() {}, close() {} };
  const methods = [layout.method, 'isIndividualReceipt', 'printContent'];
  const component = loadMethods(billing + layout.file, methods, {
    window: { location: { origin: 'http://local.test' }, open: () => printWindow },
    setTimeout() {},
  });
  Object.assign(component, {
    allvazhipad: [], individualReceiptCodes: [],
    templeName: 'Temple', templeAddress: 'Address', counterId: '1', name: 'User',
    numbertowordpipe: { transform: value => String(value) },
    getStarbyId: value => value || '', getTokenNumber: () => '',
    getTransactionType: () => 'Cash', getTimeForBill: () => 'Morning',
    formatBillDateTime: () => '14-11-2026 10:00', formatDate: value => value,
    convertDateFormat: value => value, resetForm() {},
    duplicatebilldata: rows,
  });
  configure(component);
  const data = { BillNo: '1', Billdate: '14-11-2026', Trnsmode: 'CS', vazhipadinfo: rows };
  const before = JSON.stringify(rows);
  component[layout.method](layout.duplicate ? rows : data);
  assert.equal(JSON.stringify(rows), before, 'Printing must not change saved entries or tokens');
  assert.ok(html.length > 0, 'Print HTML was generated');
  return html;
}

const pageCount = html => (html.match(/class="(?:receipt|donation)-page"/g) || []).length;
const occurrences = (html, text) => html.split(text).length - 1;

test('Grouping keeps first-seen vazhipad order, original row objects and quantities', () => {
  const rows = [entry(), entry({ Vazhipad: 'vazhipad2' }), entry({ Vazhipad: 'vazhipad3' }),
    entry({ Vazhipad: 'vazhipad2', Qty: '2', Rate: '30' })];
  const result = groupRowsByVazhipad(rows);
  assert.deepEqual(Array.from(result), [rows[0], rows[1], rows[3], rows[2]]);
  assert.equal(result[2], rows[3]);
  assert.equal(rows[2].Vazhipad, 'vazhipad3');
  assert.equal(result[2].Qty, '2');
  assert.equal(groupRowsByVazhipad([]).length, 0);
});

for (const layout of layouts) {
  const label = `${layout.duplicate ? 'Duplicate' : 'New'} ${layout.method}`;
  test(`${label}: three repeated entries remain three rows on one receipt`, () => {
    const html = render(layout, Array.from({ length: 3 }, () => entry()));
    assert.equal(occurrences(html, 'REPEATED_DEVOTEE'), 3);
    if (layout.method !== 'printDonationReceipt') assert.equal(occurrences(html, 'Aswathy'), 3);
    assert.equal(pageCount(html), 1);
  });

  test(`${label}: same-name entries retain their own stars, rates and quantities`, () => {
    const html = render(layout, [entry(), entry({ Star: 'Bharani', Rate: '30', Qty: '2', Amount: '60' })]);
    assert.equal(occurrences(html, 'REPEATED_DEVOTEE'), 2);
    if (layout.method !== 'printDonationReceipt') {
      assert.equal(occurrences(html, 'Aswathy'), 1);
      assert.equal(occurrences(html, 'Bharani'), 1);
    }
  });

  test(`${label}: matching vazhipads stay together across dates and receipt boundaries`, () => {
    const rows = [entry({ Name: 'DEVOTEE_1' }), entry({ Name: 'DEVOTEE_2', Vazhipad: 'vazhipad2' }),
      entry({ Name: 'DEVOTEE_3', Vazhipad: 'vazhipad3' }),
      entry({ Name: 'DEVOTEE_4', Vazhipad: 'vazhipad2', FromDate: '2026-11-15', ToDate: '2026-11-15',
        Fdate: '2026-11-15', Tdate: '2026-11-15', VazhipadDate: '2026-11-15',
        VM_SingleReceipt: 'Y', SingleReceipt: 'Y' })];
    assert.deepEqual(render(layout, rows).match(/DEVOTEE_\d/g),
      ['DEVOTEE_1', 'DEVOTEE_2', 'DEVOTEE_4', 'DEVOTEE_3']);
  });

  test(`${label}: Single Receipt still produces separate receipts`, () => {
    const html = render(layout, Array.from({ length: 3 }, () => entry({ VM_SingleReceipt: 'Y' })));
    assert.equal(occurrences(html, 'REPEATED_DEVOTEE'), 3);
    assert.equal(pageCount(html), 3);
  });

  test(`${label}: master Single Receipt and configured receipt codes remain effective`, () => {
    const rows = Array.from({ length: 3 }, () => entry());
    assert.equal(pageCount(render(layout, rows, c => {
      c.allvazhipad = [{ VM_Id: '1', VM_SingleReceipt: 'Y' }];
    })), 3);
    assert.equal(pageCount(render(layout, rows, c => { c.individualReceiptCodes = ['1']; })), 3);
  });
}

for (const [method, limit] of [['printReceiptsDotmetrix', 5], ['printReceiptslaserA4_4', 5],
  ['printReceiptsThermal', 100], ['laserReciptPrinter', 6]]) {
  test(`${method}: repeated rows continue onto the next page without disappearing`, () => {
    const layout = layouts.find(value => value.method === method);
    const html = render(layout, Array.from({ length: limit + 1 }, () => entry()));
    assert.equal(occurrences(html, 'REPEATED_DEVOTEE'), limit + 1);
    assert.equal(pageCount(html), 2);
  });
}

test('Inserted row scrolls into view after rendering and receives focus and selection', () => {
  const tasks = [];
  const calls = [];
  const component = loadMethods(billing + 'areareceipt/areareceipt.component.ts', ['focusOnNewRow'], {
    setTimeout: callback => tasks.push(callback),
  });
  component.nameInputs = { get: index => {
    assert.equal(index, 2, 'Focus the inserted row, including insertions in the middle');
    return { nativeElement: {
      closest: selector => ({ scrollIntoView: options => calls.push(['scroll', selector, options.block]) }),
      focus: options => calls.push(['focus', options.preventScroll]),
      select: () => calls.push(['select']),
    } };
  } };
  component.focusOnNewRow(2);
  assert.deepEqual(calls, []);
  tasks.shift()();
  assert.deepEqual(calls, [['scroll', 'tr', 'nearest'], ['focus', true], ['select']]);
  component.nameInputs = { get: () => undefined };
  component.focusOnNewRow(9);
  assert.doesNotThrow(() => tasks.shift()());
});
