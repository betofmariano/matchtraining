const assert = require('node:assert/strict');

function onlyDigits(value) {
  return value.replace(/\D/g, '');
}

function toTelefoneLimpo(value) {
  const digits = onlyDigits(value);

  if (digits.startsWith('55') && (digits.length === 12 || digits.length === 13)) {
    return digits.slice(2);
  }

  return digits;
}

assert.equal(toTelefoneLimpo('55 (11) 98888-0001'), '11988880001');
assert.equal(toTelefoneLimpo('+55 11 3333-4444'), '1133334444');
assert.equal(toTelefoneLimpo('(55) 99999-0001'), '55999990001');
assert.equal(toTelefoneLimpo('55 3333-4444'), '5533334444');
assert.equal(toTelefoneLimpo('11988880001'), '11988880001');
assert.equal(toTelefoneLimpo('988880001'), '988880001');

console.log('telefoneLimpo ok');
