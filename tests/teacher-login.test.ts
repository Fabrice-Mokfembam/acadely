import test from 'node:test';
import assert from 'node:assert/strict';
import {loginCredentials,normalizePhone} from '../lib/teacher-login.ts';

test('teacher credentials support email, international and local Cameroon numbers',()=>{
 assert.deepEqual(loginCredentials(' teacher@example.com ','secret'),{email:'teacher@example.com',password:'secret'});
 assert.deepEqual(loginCredentials('+237 676 178 054','secret'),{phone:'+237676178054',password:'secret'});
 assert.deepEqual(loginCredentials('676178054','secret'),{phone:'+237676178054',password:'secret'});
 assert.equal(normalizePhone('1234'),null);
 assert.throws(()=>loginCredentials('invalid','secret'));
});
