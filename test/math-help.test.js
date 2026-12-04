import test from 'node:test';
import assert from 'node:assert/strict';
import { MATH_HELP, helpButton, helpContent } from '../src/ui/mathHelp.js';
import { MATH_HELP_EN } from '../src/ui/mathHelpEnglish.js';
import { FORMULA_OPTIONS, FORMULA_SECTIONS } from '../src/ui/formulaPanel.js';
import katex from 'katex';

test('every math-help concept has complete Chinese and English copy with valid related links', () => {
  assert.deepEqual(Object.keys(MATH_HELP_EN).sort(), Object.keys(MATH_HELP).sort());
  for (const [key, chinese] of Object.entries(MATH_HELP)) {
    const english = helpContent(key, 'en');
    assert.ok(chinese.title.length > 2, `${key}.title Chinese copy`);
    assert.ok(english.title.length > 2, `${key}.title English copy`);
    for (const field of ['title', 'definition', 'plain', 'lab']) {
      if (field !== 'title') {
        assert.ok(chinese[field].length > 10, `${key}.${field} Chinese copy`);
        assert.ok(english[field].length > 10, `${key}.${field} English copy`);
      }
      assert.doesNotMatch(english[field], /[\u3400-\u9fff]/, `${key}.${field} leaked Chinese copy`);
    }
    for (const related of chinese.related) assert.ok(MATH_HELP[related], `${key} links to missing ${related}`);
    assert.match(helpButton(key), /data-explain=/);
    for (const expression of chinese.formulas ?? []) {
      assert.match(katex.renderToString(expression, FORMULA_OPTIONS), /<math /);
    }
  }
});

test('v1.2 parallel transport concepts are included in the shared bilingual catalogue', () => {
  for (const key of ['parallelTransport', 'holonomy', 'charts']) {
    assert.ok(MATH_HELP[key]);
    assert.ok(MATH_HELP_EN[key]);
  }
  assert.ok(MATH_HELP.parallelTransport.formulas.length >= 1);
  assert.ok(MATH_HELP.holonomy.formulas.length >= 1);
});

test('every inspector section resolves to an existing help concept', () => {
  for (const section of FORMULA_SECTIONS) {
    const helpId = section.id === 'parallel' ? 'parallelTransport' : section.id;
    assert.ok(MATH_HELP[helpId], `${section.id} must resolve to a help entry`);
  }
});
